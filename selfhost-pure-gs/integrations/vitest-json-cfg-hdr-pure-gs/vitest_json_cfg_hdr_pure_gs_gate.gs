// vitest-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc Vitest JSON config validator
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
  ((rd(s, 2006) == 4) && (rd(s, 1024) == 116) && (rd(s, 1025) == 101) && (rd(s, 1026) == 115) && (rd(s, 1027) == 116)) ? 1 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 114) && (rd(s, 1025) == 101) && (rd(s, 1026) == 115) && (rd(s, 1027) == 111) && (rd(s, 1028) == 108) && (rd(s, 1029) == 118) && (rd(s, 1030) == 101)) ? 2 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 112) && (rd(s, 1025) == 108) && (rd(s, 1026) == 117) && (rd(s, 1027) == 103) && (rd(s, 1028) == 105) && (rd(s, 1029) == 110) && (rd(s, 1030) == 115)) ? 3 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 100) && (rd(s, 1025) == 101) && (rd(s, 1026) == 102) && (rd(s, 1027) == 105) && (rd(s, 1028) == 110) && (rd(s, 1029) == 101)) ? 4 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 101) && (rd(s, 1025) == 115) && (rd(s, 1026) == 98) && (rd(s, 1027) == 117) && (rd(s, 1028) == 105) && (rd(s, 1029) == 108) && (rd(s, 1030) == 100)) ? 5 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 115) && (rd(s, 1025) == 101) && (rd(s, 1026) == 114) && (rd(s, 1027) == 118) && (rd(s, 1028) == 101) && (rd(s, 1029) == 114)) ? 6 :
  ((rd(s, 2006) == 12) && (rd(s, 1024) == 111) && (rd(s, 1025) == 112) && (rd(s, 1026) == 116) && (rd(s, 1027) == 105) && (rd(s, 1028) == 109) && (rd(s, 1029) == 105) && (rd(s, 1030) == 122) && (rd(s, 1031) == 101) && (rd(s, 1032) == 68) && (rd(s, 1033) == 101) && (rd(s, 1034) == 112) && (rd(s, 1035) == 115)) ? 7 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 98) && (rd(s, 1025) == 117) && (rd(s, 1026) == 105) && (rd(s, 1027) == 108) && (rd(s, 1028) == 100)) ? 8 :
  99;

// 1=str ($schema), 4=obj (test/resolve/define/server/optimizeDeps/build), 5=gen_arr (plugins), 6=obj_or_bool (esbuild)
fn val_kind_of(kid:int) -> int =
  (kid == 0) ? 1 :
  (kid == 3) ? 5 :
  (kid == 5) ? 6 :
  4;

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

fn step_phase_4_obj_or_bool(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 2) :
  (c == 116) ? wr(wr(wr(s, 2004, 20), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 20), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4(s:ints, c:int) -> ints =
  let vk = rd(s, 2009) in
  (is_ws(c) == 1) ? s :
  (vk == 1) ? step_phase_4_str(s, c) :
  (vk == 5) ? step_phase_4_gen_arr(s, c) :
  (vk == 6) ? step_phase_4_obj_or_bool(s, c) :
  step_phase_4_obj(s, c);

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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 44), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 118), 21, 105), 22, 116), 23, 101), 24, 115), 25, 116), 26, 46), 27, 100), 28, 101), 29, 118), 30, 47), 31, 99), 32, 111), 33, 110), 34, 102), 35, 105), 36, 103), 37, 46), 38, 106), 39, 115), 40, 111), 41, 110), 42, 34), 43, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 46), 0, 123), 1, 34), 2, 116), 3, 101), 4, 115), 5, 116), 6, 34), 7, 58), 8, 123), 9, 34), 10, 103), 11, 108), 12, 111), 13, 98), 14, 97), 15, 108), 16, 115), 17, 34), 18, 58), 19, 116), 20, 114), 21, 117), 22, 101), 23, 44), 24, 34), 25, 101), 26, 110), 27, 118), 28, 105), 29, 114), 30, 111), 31, 110), 32, 109), 33, 101), 34, 110), 35, 116), 36, 34), 37, 58), 38, 34), 39, 110), 40, 111), 41, 100), 42, 101), 43, 34), 44, 125), 45, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 66), 0, 123), 1, 34), 2, 116), 3, 101), 4, 115), 5, 116), 6, 34), 7, 58), 8, 123), 9, 34), 10, 99), 11, 111), 12, 118), 13, 101), 14, 114), 15, 97), 16, 103), 17, 101), 18, 34), 19, 58), 20, 123), 21, 34), 22, 112), 23, 114), 24, 111), 25, 118), 26, 105), 27, 100), 28, 101), 29, 114), 30, 34), 31, 58), 32, 34), 33, 118), 34, 56), 35, 34), 36, 44), 37, 34), 38, 114), 39, 101), 40, 112), 41, 111), 42, 114), 43, 116), 44, 101), 45, 114), 46, 34), 47, 58), 48, 91), 49, 34), 50, 116), 51, 101), 52, 120), 53, 116), 54, 34), 55, 44), 56, 34), 57, 106), 58, 115), 59, 111), 60, 110), 61, 34), 62, 93), 63, 125), 64, 125), 65, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 11), 0, 123), 1, 34), 2, 116), 3, 101), 4, 115), 5, 116), 6, 34), 7, 58), 8, 123), 9, 125), 10, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 34), 0, 123), 1, 34), 2, 114), 3, 101), 4, 115), 5, 111), 6, 108), 7, 118), 8, 101), 9, 34), 10, 58), 11, 123), 12, 34), 13, 97), 14, 108), 15, 105), 16, 97), 17, 115), 18, 34), 19, 58), 20, 123), 21, 34), 22, 64), 23, 34), 24, 58), 25, 34), 26, 47), 27, 115), 28, 114), 29, 99), 30, 34), 31, 125), 32, 125), 33, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 91), 12, 93), 13, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 65), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 114), 14, 101), 15, 97), 16, 99), 17, 116), 18, 34), 19, 44), 20, 123), 21, 34), 22, 110), 23, 97), 24, 109), 25, 101), 26, 34), 27, 58), 28, 34), 29, 99), 30, 117), 31, 115), 32, 116), 33, 111), 34, 109), 35, 34), 36, 44), 37, 34), 38, 101), 39, 110), 40, 102), 41, 111), 42, 114), 43, 99), 44, 101), 45, 34), 46, 58), 47, 34), 48, 112), 49, 114), 50, 101), 51, 34), 52, 125), 53, 44), 54, 116), 55, 114), 56, 117), 57, 101), 58, 44), 59, 110), 60, 117), 61, 108), 62, 108), 63, 93), 64, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 45), 0, 123), 1, 34), 2, 100), 3, 101), 4, 102), 5, 105), 6, 110), 7, 101), 8, 34), 9, 58), 10, 123), 11, 34), 12, 95), 13, 95), 14, 68), 15, 69), 16, 86), 17, 95), 18, 95), 19, 34), 20, 58), 21, 34), 22, 116), 23, 114), 24, 117), 25, 101), 26, 34), 27, 44), 28, 34), 29, 95), 30, 95), 31, 86), 32, 69), 33, 82), 34, 95), 35, 95), 36, 34), 37, 58), 38, 34), 39, 49), 40, 46), 41, 48), 42, 34), 43, 125), 44, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 49), 0, 123), 1, 34), 2, 101), 3, 115), 4, 98), 5, 117), 6, 105), 7, 108), 8, 100), 9, 34), 10, 58), 11, 123), 12, 34), 13, 106), 14, 115), 15, 120), 16, 34), 17, 58), 18, 34), 19, 97), 20, 117), 21, 116), 22, 111), 23, 109), 24, 97), 25, 116), 26, 105), 27, 99), 28, 34), 29, 44), 30, 34), 31, 116), 32, 97), 33, 114), 34, 103), 35, 101), 36, 116), 37, 34), 38, 58), 39, 34), 40, 101), 41, 115), 42, 50), 43, 48), 44, 50), 45, 50), 46, 34), 47, 125), 48, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 101), 3, 115), 4, 98), 5, 117), 6, 105), 7, 108), 8, 100), 9, 34), 10, 58), 11, 102), 12, 97), 13, 108), 14, 115), 15, 101), 16, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 101), 3, 115), 4, 98), 5, 117), 6, 105), 7, 108), 8, 100), 9, 34), 10, 58), 11, 116), 12, 114), 13, 117), 14, 101), 15, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 61), 0, 123), 1, 34), 2, 115), 3, 101), 4, 114), 5, 118), 6, 101), 7, 114), 8, 34), 9, 58), 10, 123), 11, 34), 12, 112), 13, 111), 14, 114), 15, 116), 16, 34), 17, 58), 18, 53), 19, 49), 20, 55), 21, 51), 22, 44), 23, 34), 24, 115), 25, 116), 26, 114), 27, 105), 28, 99), 29, 116), 30, 80), 31, 111), 32, 114), 33, 116), 34, 34), 35, 58), 36, 116), 37, 114), 38, 117), 39, 101), 40, 44), 41, 34), 42, 104), 43, 111), 44, 115), 45, 116), 46, 34), 47, 58), 48, 34), 49, 49), 50, 50), 51, 55), 52, 46), 53, 48), 54, 46), 55, 48), 56, 46), 57, 49), 58, 34), 59, 125), 60, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 62), 0, 123), 1, 34), 2, 111), 3, 112), 4, 116), 5, 105), 6, 109), 7, 105), 8, 122), 9, 101), 10, 68), 11, 101), 12, 112), 13, 115), 14, 34), 15, 58), 16, 123), 17, 34), 18, 105), 19, 110), 20, 99), 21, 108), 22, 117), 23, 100), 24, 101), 25, 34), 26, 58), 27, 91), 28, 34), 29, 108), 30, 111), 31, 100), 32, 97), 33, 115), 34, 104), 35, 34), 36, 93), 37, 44), 38, 34), 39, 101), 40, 120), 41, 99), 42, 108), 43, 117), 44, 100), 45, 101), 46, 34), 47, 58), 48, 91), 49, 34), 50, 102), 51, 115), 52, 101), 53, 118), 54, 101), 55, 110), 56, 116), 57, 115), 58, 34), 59, 93), 60, 125), 61, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 61), 0, 123), 1, 34), 2, 98), 3, 117), 4, 105), 5, 108), 6, 100), 7, 34), 8, 58), 9, 123), 10, 34), 11, 116), 12, 97), 13, 114), 14, 103), 15, 101), 16, 116), 17, 34), 18, 58), 19, 34), 20, 101), 21, 115), 22, 110), 23, 101), 24, 120), 25, 116), 26, 34), 27, 44), 28, 34), 29, 115), 30, 111), 31, 117), 32, 114), 33, 99), 34, 101), 35, 109), 36, 97), 37, 112), 38, 34), 39, 58), 40, 116), 41, 114), 42, 117), 43, 101), 44, 44), 45, 34), 46, 109), 47, 105), 48, 110), 49, 105), 50, 102), 51, 121), 52, 34), 53, 58), 54, 102), 55, 97), 56, 108), 57, 115), 58, 101), 59, 125), 60, 125);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 321), 0, 32), 1, 123), 2, 10), 3, 32), 4, 32), 5, 34), 6, 36), 7, 115), 8, 99), 9, 104), 10, 101), 11, 109), 12, 97), 13, 34), 14, 58), 15, 32), 16, 34), 17, 104), 18, 116), 19, 116), 20, 112), 21, 115), 22, 58), 23, 47), 24, 47), 25, 118), 26, 105), 27, 116), 28, 101), 29, 115), 30, 116), 31, 46), 32, 100), 33, 101), 34, 118), 35, 47), 36, 99), 37, 102), 38, 103), 39, 34), 40, 44), 41, 10), 42, 32), 43, 32), 44, 34), 45, 116), 46, 101), 47, 115), 48, 116), 49, 34), 50, 58), 51, 32), 52, 123), 53, 34), 54, 112), 55, 97), 56, 115), 57, 115), 58, 87), 59, 105), 60, 116), 61, 104), 62, 78), 63, 111), 64, 84), 65, 101), 66, 115), 67, 116), 68, 115), 69, 34), 70, 58), 71, 32), 72, 116), 73, 114), 74, 117), 75, 101), 76, 44), 77, 32), 78, 34), 79, 114), 80, 101), 81, 116), 82, 114), 83, 121), 84, 34), 85, 58), 86, 32), 87, 50), 88, 125), 89, 44), 90, 10), 91, 32), 92, 32), 93, 34), 94, 114), 95, 101), 96, 115), 97, 111), 98, 108), 99, 118), 100, 101), 101, 34), 102, 58), 103, 32), 104, 123), 105, 34), 106, 101), 107, 120), 108, 116), 109, 101), 110, 110), 111, 115), 112, 105), 113, 111), 114, 110), 115, 115), 116, 34), 117, 58), 118, 32), 119, 91), 120, 34), 121, 46), 122, 116), 123, 115), 124, 34), 125, 44), 126, 32), 127, 34), 128, 46), 129, 106), 130, 115), 131, 34), 132, 93), 133, 125), 134, 44), 135, 10), 136, 32), 137, 32), 138, 34), 139, 112), 140, 108), 141, 117), 142, 103), 143, 105), 144, 110), 145, 115), 146, 34), 147, 58), 148, 32), 149, 91), 150, 34), 151, 118), 152, 105), 153, 116), 154, 101), 155, 45), 156, 112), 157, 108), 158, 117), 159, 103), 160, 105), 161, 110), 162, 34), 163, 93), 164, 44), 165, 10), 166, 32), 167, 32), 168, 34), 169, 100), 170, 101), 171, 102), 172, 105), 173, 110), 174, 101), 175, 34), 176, 58), 177, 32), 178, 123), 179, 34), 180, 65), 181, 80), 182, 73), 183, 34), 184, 58), 185, 32), 186, 34), 187, 49), 188, 34), 189, 125), 190, 44), 191, 10), 192, 32), 193, 32), 194, 34), 195, 101), 196, 115), 197, 98), 198, 117), 199, 105), 200, 108), 201, 100), 202, 34), 203, 58), 204, 32), 205, 102), 206, 97), 207, 108), 208, 115), 209, 101), 210, 44), 211, 10), 212, 32), 213, 32), 214, 34), 215, 115), 216, 101), 217, 114), 218, 118), 219, 101), 220, 114), 221, 34), 222, 58), 223, 32), 224, 123), 225, 34), 226, 102), 227, 115), 228, 34), 229, 58), 230, 32), 231, 123), 232, 34), 233, 115), 234, 116), 235, 114), 236, 105), 237, 99), 238, 116), 239, 34), 240, 58), 241, 32), 242, 116), 243, 114), 244, 117), 245, 101), 246, 125), 247, 125), 248, 44), 249, 10), 250, 32), 251, 32), 252, 34), 253, 111), 254, 112), 255, 116), 256, 105), 257, 109), 258, 105), 259, 122), 260, 101), 261, 68), 262, 101), 263, 112), 264, 115), 265, 34), 266, 58), 267, 32), 268, 123), 269, 34), 270, 100), 271, 105), 272, 115), 273, 97), 274, 98), 275, 108), 276, 101), 277, 100), 278, 34), 279, 58), 280, 32), 281, 102), 282, 97), 283, 108), 284, 115), 285, 101), 286, 125), 287, 44), 288, 10), 289, 32), 290, 32), 291, 34), 292, 98), 293, 117), 294, 105), 295, 108), 296, 100), 297, 34), 298, 58), 299, 32), 300, 123), 301, 34), 302, 111), 303, 117), 304, 116), 305, 68), 306, 105), 307, 114), 308, 34), 309, 58), 310, 32), 311, 34), 312, 100), 313, 105), 314, 115), 315, 116), 316, 34), 317, 125), 318, 10), 319, 125), 320, 32);

fn load_t17(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 8), 0, 34), 1, 118), 2, 105), 3, 116), 4, 101), 5, 115), 6, 116), 7, 34);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 52), 1, 50);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 116), 1, 114), 2, 117), 3, 101);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(s, 2013, 3), 0, 123), 1, 125), 2, 120);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 117), 3, 110), 4, 107), 5, 110), 6, 111), 7, 119), 8, 110), 9, 34), 10, 58), 11, 116), 12, 114), 13, 117), 14, 101), 15, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 34), 14, 44), 15, 34), 16, 36), 17, 115), 18, 99), 19, 104), 20, 101), 21, 109), 22, 97), 23, 34), 24, 58), 25, 34), 26, 98), 27, 34), 28, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 116), 3, 101), 4, 115), 5, 116), 6, 34), 7, 58), 8, 123), 9, 125), 10, 44), 11, 34), 12, 116), 13, 101), 14, 115), 15, 116), 16, 34), 17, 58), 18, 123), 19, 125), 20, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 30), 0, 123), 1, 34), 2, 101), 3, 115), 4, 98), 5, 117), 6, 105), 7, 108), 8, 100), 9, 34), 10, 58), 11, 102), 12, 97), 13, 108), 14, 115), 15, 101), 16, 44), 17, 34), 18, 101), 19, 115), 20, 98), 21, 117), 22, 105), 23, 108), 24, 100), 25, 34), 26, 58), 27, 123), 28, 125), 29, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 49), 12, 50), 13, 51), 14, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 11), 0, 123), 1, 34), 2, 116), 3, 101), 4, 115), 5, 116), 6, 34), 7, 58), 8, 91), 9, 93), 10, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 116), 3, 101), 4, 115), 5, 116), 6, 34), 7, 58), 8, 34), 9, 110), 10, 111), 11, 100), 12, 101), 13, 34), 14, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 114), 3, 101), 4, 115), 5, 111), 6, 108), 7, 118), 8, 101), 9, 34), 10, 58), 11, 116), 12, 114), 13, 117), 14, 101), 15, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 123), 12, 125), 13, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 34), 12, 114), 13, 101), 14, 97), 15, 99), 16, 116), 17, 34), 18, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 100), 3, 101), 4, 102), 5, 105), 6, 110), 7, 101), 8, 34), 9, 58), 10, 91), 11, 93), 12, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 101), 3, 115), 4, 98), 5, 117), 6, 105), 7, 108), 8, 100), 9, 34), 10, 58), 11, 34), 12, 101), 13, 115), 14, 50), 15, 48), 16, 50), 17, 48), 18, 34), 19, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 101), 3, 115), 4, 98), 5, 117), 6, 105), 7, 108), 8, 100), 9, 34), 10, 58), 11, 110), 12, 117), 13, 108), 14, 108), 15, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 115), 3, 101), 4, 114), 5, 118), 6, 101), 7, 114), 8, 34), 9, 58), 10, 53), 11, 49), 12, 55), 13, 51), 14, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 111), 3, 112), 4, 116), 5, 105), 6, 109), 7, 105), 8, 122), 9, 101), 10, 68), 11, 101), 12, 112), 13, 115), 14, 34), 15, 58), 16, 102), 17, 97), 18, 108), 19, 115), 20, 101), 21, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 98), 3, 117), 4, 105), 5, 108), 6, 100), 7, 34), 8, 58), 9, 91), 10, 93), 11, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 116), 3, 101), 4, 115), 5, 116), 6, 34), 7, 58), 8, 123), 9, 125), 10, 44), 11, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 115), 9, 34), 10, 58), 11, 91), 12, 34), 13, 97), 14, 34), 15, 44), 16, 93), 17, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 116), 3, 101), 4, 115), 5, 116), 6, 34), 7, 58), 8, 123), 9, 34), 10, 97), 11, 34), 12, 58), 13, 49), 14, 44), 15, 125), 16, 125);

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
    4007, 1448366932);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
