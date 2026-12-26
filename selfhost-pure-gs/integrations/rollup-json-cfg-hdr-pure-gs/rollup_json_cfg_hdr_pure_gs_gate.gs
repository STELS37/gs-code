// rollup-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc Rollup JSON config validator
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
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 105) && (rd(s, 1025) == 110) && (rd(s, 1026) == 112) && (rd(s, 1027) == 117) && (rd(s, 1028) == 116)) ? 1 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 111) && (rd(s, 1025) == 117) && (rd(s, 1026) == 116) && (rd(s, 1027) == 112) && (rd(s, 1028) == 117) && (rd(s, 1029) == 116)) ? 2 :
  ((rd(s, 2006) == 8) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 116) && (rd(s, 1027) == 101) && (rd(s, 1028) == 114) && (rd(s, 1029) == 110) && (rd(s, 1030) == 97) && (rd(s, 1031) == 108)) ? 3 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 112) && (rd(s, 1025) == 108) && (rd(s, 1026) == 117) && (rd(s, 1027) == 103) && (rd(s, 1028) == 105) && (rd(s, 1029) == 110) && (rd(s, 1030) == 115)) ? 4 :
  ((rd(s, 2006) == 9) && (rd(s, 1024) == 116) && (rd(s, 1025) == 114) && (rd(s, 1026) == 101) && (rd(s, 1027) == 101) && (rd(s, 1028) == 115) && (rd(s, 1029) == 104) && (rd(s, 1030) == 97) && (rd(s, 1031) == 107) && (rd(s, 1032) == 101)) ? 5 :
  ((rd(s, 2006) == 23) && (rd(s, 1024) == 112) && (rd(s, 1025) == 114) && (rd(s, 1026) == 101) && (rd(s, 1027) == 115) && (rd(s, 1028) == 101) && (rd(s, 1029) == 114) && (rd(s, 1030) == 118) && (rd(s, 1031) == 101) && (rd(s, 1032) == 69) && (rd(s, 1033) == 110) && (rd(s, 1034) == 116) && (rd(s, 1035) == 114) && (rd(s, 1036) == 121) && (rd(s, 1037) == 83) && (rd(s, 1038) == 105) && (rd(s, 1039) == 103) && (rd(s, 1040) == 110) && (rd(s, 1041) == 97) && (rd(s, 1042) == 116) && (rd(s, 1043) == 117) && (rd(s, 1044) == 114) && (rd(s, 1045) == 101) && (rd(s, 1046) == 115)) ? 6 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 99) && (rd(s, 1025) == 97) && (rd(s, 1026) == 99) && (rd(s, 1027) == 104) && (rd(s, 1028) == 101)) ? 7 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 119) && (rd(s, 1025) == 97) && (rd(s, 1026) == 116) && (rd(s, 1027) == 99) && (rd(s, 1028) == 104)) ? 8 :
  ((rd(s, 2006) == 8) && (rd(s, 1024) == 108) && (rd(s, 1025) == 111) && (rd(s, 1026) == 103) && (rd(s, 1027) == 76) && (rd(s, 1028) == 101) && (rd(s, 1029) == 118) && (rd(s, 1030) == 101) && (rd(s, 1031) == 108)) ? 9 :
  99;

fn is_valid_pes(s:ints) -> int =
  (((rd(s, 2006) == 6) && (rd(s, 1024) == 115) && (rd(s, 1025) == 116) && (rd(s, 1026) == 114) && (rd(s, 1027) == 105) && (rd(s, 1028) == 99) && (rd(s, 1029) == 116)) || ((rd(s, 2006) == 15) && (rd(s, 1024) == 97) && (rd(s, 1025) == 108) && (rd(s, 1026) == 108) && (rd(s, 1027) == 111) && (rd(s, 1028) == 119) && (rd(s, 1029) == 45) && (rd(s, 1030) == 101) && (rd(s, 1031) == 120) && (rd(s, 1032) == 116) && (rd(s, 1033) == 101) && (rd(s, 1034) == 110) && (rd(s, 1035) == 115) && (rd(s, 1036) == 105) && (rd(s, 1037) == 111) && (rd(s, 1038) == 110)) || ((rd(s, 2006) == 12) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 112) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 116) && (rd(s, 1030) == 115) && (rd(s, 1031) == 45) && (rd(s, 1032) == 111) && (rd(s, 1033) == 110) && (rd(s, 1034) == 108) && (rd(s, 1035) == 121))) ? 1 : 0;

fn is_valid_log(s:ints) -> int =
  (((rd(s, 2006) == 6) && (rd(s, 1024) == 115) && (rd(s, 1025) == 105) && (rd(s, 1026) == 108) && (rd(s, 1027) == 101) && (rd(s, 1028) == 110) && (rd(s, 1029) == 116)) || ((rd(s, 2006) == 5) && (rd(s, 1024) == 101) && (rd(s, 1025) == 114) && (rd(s, 1026) == 114) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114)) || ((rd(s, 2006) == 4) && (rd(s, 1024) == 119) && (rd(s, 1025) == 97) && (rd(s, 1026) == 114) && (rd(s, 1027) == 110)) || ((rd(s, 2006) == 4) && (rd(s, 1024) == 105) && (rd(s, 1025) == 110) && (rd(s, 1026) == 102) && (rd(s, 1027) == 111)) || ((rd(s, 2006) == 5) && (rd(s, 1024) == 100) && (rd(s, 1025) == 101) && (rd(s, 1026) == 98) && (rd(s, 1027) == 117) && (rd(s, 1028) == 103))) ? 1 : 0;

// 1=str ($schema/logLevel), 2=str_or_arr (external), 5=arr (plugins),
// 6=bool_or_obj (treeshake/cache/watch), 8=bool_or_str (preserveEntrySignatures),
// 9=str_or_arr_or_obj (input), 10=obj_or_arr (output)
fn val_kind_of(kid:int) -> int =
  ((kid == 0) || (kid == 9)) ? 1 :
  (kid == 1) ? 9 :
  (kid == 2) ? 10 :
  (kid == 3) ? 2 :
  (kid == 4) ? 5 :
  (kid == 6) ? 8 :
  6;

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
  let kid = rd(s, 2014) in
  (sl == 0) ? set_err(s, 9) :
  ((kid == 6) && (is_valid_pes(s) == 0)) ? set_err(s, 20) :
  ((kid == 9) && (is_valid_log(s) == 0)) ? set_err(s, 21) :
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

fn step_phase_4_bool_or_obj(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 2) :
  (c == 116) ? wr(wr(wr(s, 2004, 20), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 20), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4_bool_or_str(s:ints, c:int) -> ints =
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0) :
  (c == 116) ? wr(wr(wr(s, 2004, 20), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 20), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4_str_arr_obj(s:ints, c:int) -> ints =
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0) :
  (c == 91) ? push_stack(wr(wr(s, 2004, 18), 2005, 0), 4) :
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 2) :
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
  (vk == 5) ? step_phase_4_gen_arr(s, c) :
  (vk == 6) ? step_phase_4_bool_or_obj(s, c) :
  (vk == 8) ? step_phase_4_bool_or_str(s, c) :
  (vk == 9) ? step_phase_4_str_arr_obj(s, c) :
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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 46), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 114), 21, 111), 22, 108), 23, 108), 24, 117), 25, 112), 26, 106), 27, 115), 28, 46), 29, 111), 30, 114), 31, 103), 32, 47), 33, 115), 34, 99), 35, 104), 36, 101), 37, 109), 38, 97), 39, 46), 40, 106), 41, 115), 42, 111), 43, 110), 44, 34), 45, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 24), 0, 123), 1, 34), 2, 105), 3, 110), 4, 112), 5, 117), 6, 116), 7, 34), 8, 58), 9, 34), 10, 115), 11, 114), 12, 99), 13, 47), 14, 105), 15, 110), 16, 100), 17, 101), 18, 120), 19, 46), 20, 106), 21, 115), 22, 34), 23, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 33), 0, 123), 1, 34), 2, 105), 3, 110), 4, 112), 5, 117), 6, 116), 7, 34), 8, 58), 9, 91), 10, 34), 11, 115), 12, 114), 13, 99), 14, 47), 15, 97), 16, 46), 17, 106), 18, 115), 19, 34), 20, 44), 21, 34), 22, 115), 23, 114), 24, 99), 25, 47), 26, 98), 27, 46), 28, 106), 29, 115), 30, 34), 31, 93), 32, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 32), 0, 123), 1, 34), 2, 105), 3, 110), 4, 112), 5, 117), 6, 116), 7, 34), 8, 58), 9, 123), 10, 34), 11, 109), 12, 97), 13, 105), 14, 110), 15, 34), 16, 58), 17, 34), 18, 115), 19, 114), 20, 99), 21, 47), 22, 109), 23, 97), 24, 105), 25, 110), 26, 46), 27, 106), 28, 115), 29, 34), 30, 125), 31, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 51), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 112), 6, 117), 7, 116), 8, 34), 9, 58), 10, 123), 11, 34), 12, 102), 13, 105), 14, 108), 15, 101), 16, 34), 17, 58), 18, 34), 19, 100), 20, 105), 21, 115), 22, 116), 23, 47), 24, 98), 25, 117), 26, 110), 27, 100), 28, 108), 29, 101), 30, 46), 31, 106), 32, 115), 33, 34), 34, 44), 35, 34), 36, 102), 37, 111), 38, 114), 39, 109), 40, 97), 41, 116), 42, 34), 43, 58), 44, 34), 45, 101), 46, 115), 47, 109), 48, 34), 49, 125), 50, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 46), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 112), 6, 117), 7, 116), 8, 34), 9, 58), 10, 91), 11, 123), 12, 34), 13, 102), 14, 111), 15, 114), 16, 109), 17, 97), 18, 116), 19, 34), 20, 58), 21, 34), 22, 99), 23, 106), 24, 115), 25, 34), 26, 125), 27, 44), 28, 123), 29, 34), 30, 102), 31, 111), 32, 114), 33, 109), 34, 97), 35, 116), 36, 34), 37, 58), 38, 34), 39, 101), 40, 115), 41, 109), 42, 34), 43, 125), 44, 93), 45, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 114), 7, 110), 8, 97), 9, 108), 10, 34), 11, 58), 12, 34), 13, 108), 14, 111), 15, 100), 16, 97), 17, 115), 18, 104), 19, 34), 20, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 34), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 114), 7, 110), 8, 97), 9, 108), 10, 34), 11, 58), 12, 91), 13, 34), 14, 114), 15, 101), 16, 97), 17, 99), 18, 116), 19, 34), 20, 44), 21, 34), 22, 114), 23, 101), 24, 97), 25, 99), 26, 116), 27, 45), 28, 100), 29, 111), 30, 109), 31, 34), 32, 93), 33, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 46), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 110), 14, 111), 15, 100), 16, 101), 17, 45), 18, 114), 19, 101), 20, 115), 21, 111), 22, 108), 23, 118), 24, 101), 25, 34), 26, 44), 27, 123), 28, 34), 29, 110), 30, 97), 31, 109), 32, 101), 33, 34), 34, 58), 35, 34), 36, 99), 37, 117), 38, 115), 39, 116), 40, 111), 41, 109), 42, 34), 43, 125), 44, 93), 45, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 116), 3, 114), 4, 101), 5, 101), 6, 115), 7, 104), 8, 97), 9, 107), 10, 101), 11, 34), 12, 58), 13, 102), 14, 97), 15, 108), 16, 115), 17, 101), 18, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 41), 0, 123), 1, 34), 2, 116), 3, 114), 4, 101), 5, 101), 6, 115), 7, 104), 8, 97), 9, 107), 10, 101), 11, 34), 12, 58), 13, 123), 14, 34), 15, 109), 16, 111), 17, 100), 18, 117), 19, 108), 20, 101), 21, 83), 22, 105), 23, 100), 24, 101), 25, 69), 26, 102), 27, 102), 28, 101), 29, 99), 30, 116), 31, 115), 32, 34), 33, 58), 34, 102), 35, 97), 36, 108), 37, 115), 38, 101), 39, 125), 40, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 36), 0, 123), 1, 34), 2, 112), 3, 114), 4, 101), 5, 115), 6, 101), 7, 114), 8, 118), 9, 101), 10, 69), 11, 110), 12, 116), 13, 114), 14, 121), 15, 83), 16, 105), 17, 103), 18, 110), 19, 97), 20, 116), 21, 117), 22, 114), 23, 101), 24, 115), 25, 34), 26, 58), 27, 34), 28, 115), 29, 116), 30, 114), 31, 105), 32, 99), 33, 116), 34, 34), 35, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 33), 0, 123), 1, 34), 2, 112), 3, 114), 4, 101), 5, 115), 6, 101), 7, 114), 8, 118), 9, 101), 10, 69), 11, 110), 12, 116), 13, 114), 14, 121), 15, 83), 16, 105), 17, 103), 18, 110), 19, 97), 20, 116), 21, 117), 22, 114), 23, 101), 24, 115), 25, 34), 26, 58), 27, 102), 28, 97), 29, 108), 30, 115), 31, 101), 32, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 61), 0, 123), 1, 34), 2, 99), 3, 97), 4, 99), 5, 104), 6, 101), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 44), 14, 34), 15, 119), 16, 97), 17, 116), 18, 99), 19, 104), 20, 34), 21, 58), 22, 123), 23, 34), 24, 105), 25, 110), 26, 99), 27, 108), 28, 117), 29, 100), 30, 101), 31, 34), 32, 58), 33, 34), 34, 115), 35, 114), 36, 99), 37, 47), 38, 42), 39, 42), 40, 34), 41, 125), 42, 44), 43, 34), 44, 108), 45, 111), 46, 103), 47, 76), 48, 101), 49, 118), 50, 101), 51, 108), 52, 34), 53, 58), 54, 34), 55, 119), 56, 97), 57, 114), 58, 110), 59, 34), 60, 125);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 285), 0, 32), 1, 123), 2, 10), 3, 32), 4, 32), 5, 34), 6, 36), 7, 115), 8, 99), 9, 104), 10, 101), 11, 109), 12, 97), 13, 34), 14, 58), 15, 32), 16, 34), 17, 104), 18, 116), 19, 116), 20, 112), 21, 115), 22, 58), 23, 47), 24, 47), 25, 114), 26, 111), 27, 108), 28, 108), 29, 117), 30, 112), 31, 106), 32, 115), 33, 46), 34, 111), 35, 114), 36, 103), 37, 47), 38, 115), 39, 34), 40, 44), 41, 10), 42, 32), 43, 32), 44, 34), 45, 105), 46, 110), 47, 112), 48, 117), 49, 116), 50, 34), 51, 58), 52, 32), 53, 34), 54, 115), 55, 114), 56, 99), 57, 47), 58, 105), 59, 110), 60, 100), 61, 101), 62, 120), 63, 46), 64, 116), 65, 115), 66, 34), 67, 44), 68, 10), 69, 32), 70, 32), 71, 34), 72, 111), 73, 117), 74, 116), 75, 112), 76, 117), 77, 116), 78, 34), 79, 58), 80, 32), 81, 123), 82, 34), 83, 100), 84, 105), 85, 114), 86, 34), 87, 58), 88, 32), 89, 34), 90, 100), 91, 105), 92, 115), 93, 116), 94, 34), 95, 44), 96, 32), 97, 34), 98, 102), 99, 111), 100, 114), 101, 109), 102, 97), 103, 116), 104, 34), 105, 58), 106, 32), 107, 34), 108, 101), 109, 115), 110, 109), 111, 34), 112, 125), 113, 44), 114, 10), 115, 32), 116, 32), 117, 34), 118, 101), 119, 120), 120, 116), 121, 101), 122, 114), 123, 110), 124, 97), 125, 108), 126, 34), 127, 58), 128, 32), 129, 91), 130, 34), 131, 102), 132, 115), 133, 101), 134, 118), 135, 101), 136, 110), 137, 116), 138, 115), 139, 34), 140, 93), 141, 44), 142, 10), 143, 32), 144, 32), 145, 34), 146, 112), 147, 108), 148, 117), 149, 103), 150, 105), 151, 110), 152, 115), 153, 34), 154, 58), 155, 32), 156, 91), 157, 93), 158, 44), 159, 10), 160, 32), 161, 32), 162, 34), 163, 116), 164, 114), 165, 101), 166, 101), 167, 115), 168, 104), 169, 97), 170, 107), 171, 101), 172, 34), 173, 58), 174, 32), 175, 116), 176, 114), 177, 117), 178, 101), 179, 44), 180, 10), 181, 32), 182, 32), 183, 34), 184, 112), 185, 114), 186, 101), 187, 115), 188, 101), 189, 114), 190, 118), 191, 101), 192, 69), 193, 110), 194, 116), 195, 114), 196, 121), 197, 83), 198, 105), 199, 103), 200, 110), 201, 97), 202, 116), 203, 117), 204, 114), 205, 101), 206, 115), 207, 34), 208, 58), 209, 32), 210, 34), 211, 101), 212, 120), 213, 112), 214, 111), 215, 114), 216, 116), 217, 115), 218, 45), 219, 111), 220, 110), 221, 108), 222, 121), 223, 34), 224, 44), 225, 10), 226, 32), 227, 32), 228, 34), 229, 99), 230, 97), 231, 99), 232, 104), 233, 101), 234, 34), 235, 58), 236, 32), 237, 102), 238, 97), 239, 108), 240, 115), 241, 101), 242, 44), 243, 10), 244, 32), 245, 32), 246, 34), 247, 119), 248, 97), 249, 116), 250, 99), 251, 104), 252, 34), 253, 58), 254, 32), 255, 102), 256, 97), 257, 108), 258, 115), 259, 101), 260, 44), 261, 10), 262, 32), 263, 32), 264, 34), 265, 108), 266, 111), 267, 103), 268, 76), 269, 101), 270, 118), 271, 101), 272, 108), 273, 34), 274, 58), 275, 32), 276, 34), 277, 105), 278, 110), 279, 102), 280, 111), 281, 34), 282, 10), 283, 125), 284, 32);

fn load_t17(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 8), 0, 34), 1, 114), 2, 111), 3, 108), 4, 108), 5, 117), 6, 112), 7, 34);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 49), 1, 50);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(s, 2013, 5), 0, 102), 1, 97), 2, 108), 3, 115), 4, 101);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(s, 2013, 3), 0, 123), 1, 125), 2, 120);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 111), 3, 110), 4, 119), 5, 97), 6, 114), 7, 110), 8, 34), 9, 58), 10, 116), 11, 114), 12, 117), 13, 101), 14, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 31), 0, 123), 1, 34), 2, 105), 3, 110), 4, 112), 5, 117), 6, 116), 7, 34), 8, 58), 9, 34), 10, 97), 11, 46), 12, 106), 13, 115), 14, 34), 15, 44), 16, 34), 17, 105), 18, 110), 19, 112), 20, 117), 21, 116), 22, 34), 23, 58), 24, 34), 25, 98), 26, 46), 27, 106), 28, 115), 29, 34), 30, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 112), 6, 117), 7, 116), 8, 34), 9, 58), 10, 123), 11, 125), 12, 44), 13, 34), 14, 111), 15, 117), 16, 116), 17, 112), 18, 117), 19, 116), 20, 34), 21, 58), 22, 91), 23, 93), 24, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 38), 0, 123), 1, 34), 2, 108), 3, 111), 4, 103), 5, 76), 6, 101), 7, 118), 8, 101), 9, 108), 10, 34), 11, 58), 12, 34), 13, 119), 14, 97), 15, 114), 16, 110), 17, 34), 18, 44), 19, 34), 20, 108), 21, 111), 22, 103), 23, 76), 24, 101), 25, 118), 26, 101), 27, 108), 28, 34), 29, 58), 30, 34), 31, 100), 32, 101), 33, 98), 34, 117), 35, 103), 36, 34), 37, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 49), 12, 50), 13, 51), 14, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 105), 3, 110), 4, 112), 5, 117), 6, 116), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 105), 3, 110), 4, 112), 5, 117), 6, 116), 7, 34), 8, 58), 9, 34), 10, 34), 11, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 112), 6, 117), 7, 116), 8, 34), 9, 58), 10, 34), 11, 100), 12, 105), 13, 115), 14, 116), 15, 34), 16, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 112), 6, 117), 7, 116), 8, 34), 9, 58), 10, 102), 11, 97), 12, 108), 13, 115), 14, 101), 15, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 114), 7, 110), 8, 97), 9, 108), 10, 34), 11, 58), 12, 123), 13, 125), 14, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 123), 12, 125), 13, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 26), 0, 123), 1, 34), 2, 116), 3, 114), 4, 101), 5, 101), 6, 115), 7, 104), 8, 97), 9, 107), 10, 101), 11, 34), 12, 58), 13, 34), 14, 97), 15, 103), 16, 103), 17, 114), 18, 101), 19, 115), 20, 115), 21, 105), 22, 118), 23, 101), 24, 34), 25, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 112), 3, 114), 4, 101), 5, 115), 6, 101), 7, 114), 8, 118), 9, 101), 10, 69), 11, 110), 12, 116), 13, 114), 14, 121), 15, 83), 16, 105), 17, 103), 18, 110), 19, 97), 20, 116), 21, 117), 22, 114), 23, 101), 24, 115), 25, 34), 26, 58), 27, 34), 28, 108), 29, 111), 30, 111), 31, 115), 32, 101), 33, 34), 34, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 11), 0, 123), 1, 34), 2, 99), 3, 97), 4, 99), 5, 104), 6, 101), 7, 34), 8, 58), 9, 49), 10, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 119), 3, 97), 4, 116), 5, 99), 6, 104), 7, 34), 8, 58), 9, 34), 10, 121), 11, 101), 12, 115), 13, 34), 14, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 108), 3, 111), 4, 103), 5, 76), 6, 101), 7, 118), 8, 101), 9, 108), 10, 34), 11, 58), 12, 34), 13, 118), 14, 101), 15, 114), 16, 98), 17, 111), 18, 115), 19, 101), 20, 34), 21, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 108), 3, 111), 4, 103), 5, 76), 6, 101), 7, 118), 8, 101), 9, 108), 10, 34), 11, 58), 12, 116), 13, 114), 14, 117), 15, 101), 16, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 105), 3, 110), 4, 112), 5, 117), 6, 116), 7, 34), 8, 58), 9, 34), 10, 97), 11, 46), 12, 106), 13, 115), 14, 34), 15, 44), 16, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 101), 3, 120), 4, 116), 5, 101), 6, 114), 7, 110), 8, 97), 9, 108), 10, 34), 11, 58), 12, 91), 13, 34), 14, 97), 15, 34), 16, 44), 17, 93), 18, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 92), 14, 120), 15, 98), 16, 34), 17, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 105), 3, 110), 4, 112), 5, 117), 6, 116), 7, 34), 8, 58), 9, 34), 10, 97), 11, 1), 12, 98), 13, 34), 14, 125);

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
    4007, 1380928592);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
