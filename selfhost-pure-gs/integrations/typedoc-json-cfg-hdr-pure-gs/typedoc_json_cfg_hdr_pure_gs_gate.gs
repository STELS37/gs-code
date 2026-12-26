// typedoc-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc TypeDoc typedoc.json validator
// Strictly linear s:ints, flat iterate(), no bit-31 shifts, no nested ints_set in ternaries.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int =
  ((c == 32) || (c == 9) || (c == 10) || (c == 13)) ? 1 : 0;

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
  ) : (
    (pos == 0) ? 102 : (pos == 1) ? 97 : (pos == 2) ? 108 : (pos == 3) ? 115 : (pos == 4) ? 101 : 0
  );

fn lit_len(kind:int) -> int =
  (kind == 1) ? 4 : 5;

fn key_id_of(s:ints) -> int =
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 36) && (rd(s, 1025) == 115) && (rd(s, 1026) == 99) && (rd(s, 1027) == 104) && (rd(s, 1028) == 101) && (rd(s, 1029) == 109) && (rd(s, 1030) == 97)) ? 0 :
  ((rd(s, 2006) == 11) && (rd(s, 1024) == 101) && (rd(s, 1025) == 110) && (rd(s, 1026) == 116) && (rd(s, 1027) == 114) && (rd(s, 1028) == 121) && (rd(s, 1029) == 80) && (rd(s, 1030) == 111) && (rd(s, 1031) == 105) && (rd(s, 1032) == 110) && (rd(s, 1033) == 116) && (rd(s, 1034) == 115)) ? 1 :
  ((rd(s, 2006) == 3) && (rd(s, 1024) == 111) && (rd(s, 1025) == 117) && (rd(s, 1026) == 116)) ? 2 :
  ((rd(s, 2006) == 8) && (rd(s, 1024) == 116) && (rd(s, 1025) == 115) && (rd(s, 1026) == 99) && (rd(s, 1027) == 111) && (rd(s, 1028) == 110) && (rd(s, 1029) == 102) && (rd(s, 1030) == 105) && (rd(s, 1031) == 103)) ? 3 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101)) ? 4 :
  ((rd(s, 2006) == 14) && (rd(s, 1024) == 105) && (rd(s, 1025) == 110) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101) && (rd(s, 1031) == 86) && (rd(s, 1032) == 101) && (rd(s, 1033) == 114) && (rd(s, 1034) == 115) && (rd(s, 1035) == 105) && (rd(s, 1036) == 111) && (rd(s, 1037) == 110)) ? 5 :
  ((rd(s, 2006) == 14) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101) && (rd(s, 1031) == 80) && (rd(s, 1032) == 114) && (rd(s, 1033) == 105) && (rd(s, 1034) == 118) && (rd(s, 1035) == 97) && (rd(s, 1036) == 116) && (rd(s, 1037) == 101)) ? 6 :
  ((rd(s, 2006) == 16) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101) && (rd(s, 1031) == 80) && (rd(s, 1032) == 114) && (rd(s, 1033) == 111) && (rd(s, 1034) == 116) && (rd(s, 1035) == 101) && (rd(s, 1036) == 99) && (rd(s, 1037) == 116) && (rd(s, 1038) == 101) && (rd(s, 1039) == 100)) ? 7 :
  ((rd(s, 2006) == 15) && (rd(s, 1024) == 101) && (rd(s, 1025) == 120) && (rd(s, 1026) == 99) && (rd(s, 1027) == 108) && (rd(s, 1028) == 117) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101) && (rd(s, 1031) == 73) && (rd(s, 1032) == 110) && (rd(s, 1033) == 116) && (rd(s, 1034) == 101) && (rd(s, 1035) == 114) && (rd(s, 1036) == 110) && (rd(s, 1037) == 97) && (rd(s, 1038) == 108)) ? 8 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 114) && (rd(s, 1025) == 101) && (rd(s, 1026) == 97) && (rd(s, 1027) == 100) && (rd(s, 1028) == 109) && (rd(s, 1029) == 101)) ? 9 :
  ((rd(s, 2006) == 4) && (rd(s, 1024) == 110) && (rd(s, 1025) == 97) && (rd(s, 1026) == 109) && (rd(s, 1027) == 101)) ? 10 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 112) && (rd(s, 1025) == 108) && (rd(s, 1026) == 117) && (rd(s, 1027) == 103) && (rd(s, 1028) == 105) && (rd(s, 1029) == 110)) ? 11 :
  99;

// 1 = non-empty string, 2 = array of non-empty strings, 3 = boolean
fn val_kind_of(kid:int) -> int =
  ((kid == 1) || (kid == 4) || (kid == 11)) ? 2 :
  ((kid == 5) || (kid == 6) || (kid == 7) || (kid == 8)) ? 3 :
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
  0;

fn bit_set(mask:int, kid:int) -> int =
  let b = key_bit_of(kid) in
  (b == 0) ? 0 : (((mask / b) % 2) >= 1 ? 1 : 0);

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

fn finish_str_val(s:ints) -> ints =
  let sl = rd(s, 2006) in
  let in_arr = rd(s, 2012) in
  (sl == 0) ? set_err(s, (in_arr == 1) ? 15 : 9) :
  wr(wr(s, 2004, (in_arr == 1) ? 9 : 7), 2005, 0);

fn step_phase_0(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 123) ? wr(wr(wr(wr(s, 2001, 1), 2003, 1), 2004, 1), 2005, 0) :
  set_err(s, 2);

fn step_phase_1(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 125) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 10)) :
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

fn step_phase_4_arr(s:ints, c:int) -> ints =
  (c == 91) ? wr(wr(wr(wr(s, 2003, 2), 2004, 8), 2005, 0), 2012, 1) :
  set_err(s, 11);

fn step_phase_4_bool(s:ints, c:int) -> ints =
  (c == 116) ? wr(wr(wr(s, 2004, 6), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 6), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4(s:ints, c:int) -> ints =
  let vk = rd(s, 2009) in
  (is_ws(c) == 1) ? s :
  (vk == 1) ? step_phase_4_str(s, c) :
  (vk == 2) ? step_phase_4_arr(s, c) :
  step_phase_4_bool(s, c);

fn step_phase_5(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_str_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? finish_str_val(s) :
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
  (c == 125) ? wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 10) :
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
  step_phase_10(s, c);

fn step_doc(s:ints, i:int, d:int) -> ints =
  let len = rd(s, 2013) in
  let err = rd(s, 2000) in
  let ph = rd(s, 2004) in
  let c = rd(s, i) in
  let in_str = ((ph == 2) || (ph == 5)) ? 1 : 0 in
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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 45), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 116), 21, 121), 22, 112), 23, 101), 24, 100), 25, 111), 26, 99), 27, 46), 28, 111), 29, 114), 30, 103), 31, 47), 32, 115), 33, 99), 34, 104), 35, 101), 36, 109), 37, 97), 38, 46), 39, 106), 40, 115), 41, 111), 42, 110), 43, 34), 44, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 47), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 80), 8, 111), 9, 105), 10, 110), 11, 116), 12, 115), 13, 34), 14, 58), 15, 91), 16, 34), 17, 115), 18, 114), 19, 99), 20, 47), 21, 105), 22, 110), 23, 100), 24, 101), 25, 120), 26, 46), 27, 116), 28, 115), 29, 34), 30, 44), 31, 34), 32, 115), 33, 114), 34, 99), 35, 47), 36, 117), 37, 116), 38, 105), 39, 108), 40, 115), 41, 46), 42, 116), 43, 115), 44, 34), 45, 93), 46, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 34), 6, 58), 7, 34), 8, 100), 9, 111), 10, 99), 11, 115), 12, 34), 13, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 34), 0, 123), 1, 34), 2, 116), 3, 115), 4, 99), 5, 111), 6, 110), 7, 102), 8, 105), 9, 103), 10, 34), 11, 58), 12, 34), 13, 116), 14, 115), 15, 99), 16, 111), 17, 110), 18, 102), 19, 105), 20, 103), 21, 46), 22, 98), 23, 117), 24, 105), 25, 108), 26, 100), 27, 46), 28, 106), 29, 115), 30, 111), 31, 110), 32, 34), 33, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 45), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 34), 13, 42), 14, 42), 15, 47), 16, 42), 17, 46), 18, 116), 19, 101), 20, 115), 21, 116), 22, 46), 23, 116), 24, 115), 25, 34), 26, 44), 27, 34), 28, 42), 29, 42), 30, 47), 31, 105), 32, 110), 33, 116), 34, 101), 35, 114), 36, 110), 37, 97), 38, 108), 39, 47), 40, 42), 41, 42), 42, 34), 43, 93), 44, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 86), 10, 101), 11, 114), 12, 115), 13, 105), 14, 111), 15, 110), 16, 34), 17, 58), 18, 116), 19, 114), 20, 117), 21, 101), 22, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 80), 10, 114), 11, 105), 12, 118), 13, 97), 14, 116), 15, 101), 16, 34), 17, 58), 18, 116), 19, 114), 20, 117), 21, 101), 22, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 26), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 80), 10, 114), 11, 111), 12, 116), 13, 101), 14, 99), 15, 116), 16, 101), 17, 100), 18, 34), 19, 58), 20, 102), 21, 97), 22, 108), 23, 115), 24, 101), 25, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 24), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 73), 10, 110), 11, 116), 12, 101), 13, 114), 14, 110), 15, 97), 16, 108), 17, 34), 18, 58), 19, 116), 20, 114), 21, 117), 22, 101), 23, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 114), 3, 101), 4, 97), 5, 100), 6, 109), 7, 101), 8, 34), 9, 58), 10, 34), 11, 110), 12, 111), 13, 110), 14, 101), 15, 34), 16, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 110), 3, 97), 4, 109), 5, 101), 6, 34), 7, 58), 8, 34), 9, 71), 10, 83), 11, 32), 12, 67), 13, 111), 14, 100), 15, 101), 16, 32), 17, 65), 18, 80), 19, 73), 20, 34), 21, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 38), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 34), 9, 58), 10, 91), 11, 34), 12, 116), 13, 121), 14, 112), 15, 101), 16, 100), 17, 111), 18, 99), 19, 45), 20, 112), 21, 108), 22, 117), 23, 103), 24, 105), 25, 110), 26, 45), 27, 109), 28, 97), 29, 114), 30, 107), 31, 100), 32, 111), 33, 119), 34, 110), 35, 34), 36, 93), 37, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 43), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 80), 8, 111), 9, 105), 10, 110), 11, 116), 12, 115), 13, 34), 14, 58), 15, 91), 16, 93), 17, 44), 18, 34), 19, 101), 20, 120), 21, 99), 22, 108), 23, 117), 24, 100), 25, 101), 26, 34), 27, 58), 28, 91), 29, 93), 30, 44), 31, 34), 32, 112), 33, 108), 34, 117), 35, 103), 36, 105), 37, 110), 38, 34), 39, 58), 40, 91), 41, 93), 42, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 364), 0, 123), 1, 10), 2, 32), 3, 32), 4, 34), 5, 36), 6, 115), 7, 99), 8, 104), 9, 101), 10, 109), 11, 97), 12, 34), 13, 58), 14, 32), 15, 34), 16, 104), 17, 116), 18, 116), 19, 112), 20, 115), 21, 58), 22, 47), 23, 47), 24, 116), 25, 121), 26, 112), 27, 101), 28, 100), 29, 111), 30, 99), 31, 46), 32, 111), 33, 114), 34, 103), 35, 47), 36, 115), 37, 99), 38, 104), 39, 101), 40, 109), 41, 97), 42, 46), 43, 106), 44, 115), 45, 111), 46, 110), 47, 34), 48, 44), 49, 10), 50, 32), 51, 32), 52, 34), 53, 101), 54, 110), 55, 116), 56, 114), 57, 121), 58, 80), 59, 111), 60, 105), 61, 110), 62, 116), 63, 115), 64, 34), 65, 58), 66, 32), 67, 91), 68, 34), 69, 115), 70, 114), 71, 99), 72, 47), 73, 105), 74, 110), 75, 100), 76, 101), 77, 120), 78, 46), 79, 116), 80, 115), 81, 34), 82, 93), 83, 44), 84, 10), 85, 32), 86, 32), 87, 34), 88, 111), 89, 117), 90, 116), 91, 34), 92, 58), 93, 32), 94, 34), 95, 100), 96, 111), 97, 99), 98, 115), 99, 47), 100, 97), 101, 112), 102, 105), 103, 34), 104, 44), 105, 10), 106, 32), 107, 32), 108, 34), 109, 116), 110, 115), 111, 99), 112, 111), 113, 110), 114, 102), 115, 105), 116, 103), 117, 34), 118, 58), 119, 32), 120, 34), 121, 116), 122, 115), 123, 99), 124, 111), 125, 110), 126, 102), 127, 105), 128, 103), 129, 46), 130, 106), 131, 115), 132, 111), 133, 110), 134, 34), 135, 44), 136, 10), 137, 32), 138, 32), 139, 34), 140, 101), 141, 120), 142, 99), 143, 108), 144, 117), 145, 100), 146, 101), 147, 34), 148, 58), 149, 32), 150, 91), 151, 34), 152, 42), 153, 42), 154, 47), 155, 42), 156, 46), 157, 115), 158, 112), 159, 101), 160, 99), 161, 46), 162, 116), 163, 115), 164, 34), 165, 93), 166, 44), 167, 10), 168, 32), 169, 32), 170, 34), 171, 105), 172, 110), 173, 99), 174, 108), 175, 117), 176, 100), 177, 101), 178, 86), 179, 101), 180, 114), 181, 115), 182, 105), 183, 111), 184, 110), 185, 34), 186, 58), 187, 32), 188, 116), 189, 114), 190, 117), 191, 101), 192, 44), 193, 10), 194, 32), 195, 32), 196, 34), 197, 101), 198, 120), 199, 99), 200, 108), 201, 117), 202, 100), 203, 101), 204, 80), 205, 114), 206, 105), 207, 118), 208, 97), 209, 116), 210, 101), 211, 34), 212, 58), 213, 32), 214, 116), 215, 114), 216, 117), 217, 101), 218, 44), 219, 10), 220, 32), 221, 32), 222, 34), 223, 101), 224, 120), 225, 99), 226, 108), 227, 117), 228, 100), 229, 101), 230, 80), 231, 114), 232, 111), 233, 116), 234, 101), 235, 99), 236, 116), 237, 101), 238, 100), 239, 34), 240, 58), 241, 32), 242, 102), 243, 97), 244, 108), 245, 115), 246, 101), 247, 44), 248, 10), 249, 32), 250, 32), 251, 34), 252, 101), 253, 120), 254, 99), 255, 108), 256, 117), 257, 100), 258, 101), 259, 73), 260, 110), 261, 116), 262, 101), 263, 114), 264, 110), 265, 97), 266, 108), 267, 34), 268, 58), 269, 32), 270, 116), 271, 114), 272, 117), 273, 101), 274, 44), 275, 10), 276, 32), 277, 32), 278, 34), 279, 114), 280, 101), 281, 97), 282, 100), 283, 109), 284, 101), 285, 34), 286, 58), 287, 32), 288, 34), 289, 82), 290, 69), 291, 65), 292, 68), 293, 77), 294, 69), 295, 46), 296, 109), 297, 100), 298, 34), 299, 44), 300, 10), 301, 32), 302, 32), 303, 34), 304, 110), 305, 97), 306, 109), 307, 101), 308, 34), 309, 58), 310, 32), 311, 34), 312, 77), 313, 121), 314, 32), 315, 76), 316, 105), 317, 98), 318, 34), 319, 44), 320, 10), 321, 32), 322, 32), 323, 34), 324, 112), 325, 108), 326, 117), 327, 103), 328, 105), 329, 110), 330, 34), 331, 58), 332, 32), 333, 91), 334, 34), 335, 116), 336, 121), 337, 112), 338, 101), 339, 100), 340, 111), 341, 99), 342, 45), 343, 112), 344, 108), 345, 117), 346, 103), 347, 105), 348, 110), 349, 45), 350, 109), 351, 100), 352, 110), 353, 45), 354, 108), 355, 105), 356, 110), 357, 107), 358, 115), 359, 34), 360, 93), 361, 10), 362, 125), 363, 10);

fn load_t16(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t17(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 116), 1, 114), 2, 117), 3, 101);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 123), 1, 125), 2, 123), 3, 125);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 117), 3, 110), 4, 107), 5, 110), 6, 111), 7, 119), 8, 110), 9, 75), 10, 101), 11, 121), 12, 34), 13, 58), 14, 34), 15, 120), 16, 34), 17, 125);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 34), 14, 44), 15, 34), 16, 36), 17, 115), 18, 99), 19, 104), 20, 101), 21, 109), 22, 97), 23, 34), 24, 58), 25, 34), 26, 98), 27, 34), 28, 125);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 41), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 80), 8, 111), 9, 105), 10, 110), 11, 116), 12, 115), 13, 34), 14, 58), 15, 91), 16, 34), 17, 97), 18, 34), 19, 93), 20, 44), 21, 34), 22, 101), 23, 110), 24, 116), 25, 114), 26, 121), 27, 80), 28, 111), 29, 105), 30, 110), 31, 116), 32, 115), 33, 34), 34, 58), 35, 91), 36, 34), 37, 98), 38, 34), 39, 93), 40, 125);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 110), 3, 97), 4, 109), 5, 101), 6, 34), 7, 58), 8, 34), 9, 97), 10, 34), 11, 44), 12, 34), 13, 110), 14, 97), 15, 109), 16, 101), 17, 34), 18, 58), 19, 34), 20, 98), 21, 34), 22, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 46), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 86), 10, 101), 11, 114), 12, 115), 13, 105), 14, 111), 15, 110), 16, 34), 17, 58), 18, 116), 19, 114), 20, 117), 21, 101), 22, 44), 23, 34), 24, 105), 25, 110), 26, 99), 27, 108), 28, 117), 29, 100), 30, 101), 31, 86), 32, 101), 33, 114), 34, 115), 35, 105), 36, 111), 37, 110), 38, 34), 39, 58), 40, 102), 41, 97), 42, 108), 43, 115), 44, 101), 45, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 34), 6, 58), 7, 34), 8, 100), 9, 111), 10, 99), 11, 115), 12, 34), 13, 44), 14, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 34), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 80), 8, 111), 9, 105), 10, 110), 11, 116), 12, 115), 13, 34), 14, 58), 15, 91), 16, 34), 17, 115), 18, 114), 19, 99), 20, 47), 21, 105), 22, 110), 23, 100), 24, 101), 25, 120), 26, 46), 27, 116), 28, 115), 29, 34), 30, 44), 31, 93), 32, 44), 33, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 112), 3, 108), 4, 117), 5, 103), 6, 105), 7, 110), 8, 34), 9, 58), 10, 91), 11, 34), 12, 112), 13, 49), 14, 34), 15, 44), 16, 93), 17, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 49), 12, 50), 13, 51), 14, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 10), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 34), 6, 58), 7, 34), 8, 34), 9, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 30), 0, 123), 1, 34), 2, 116), 3, 115), 4, 99), 5, 111), 6, 110), 7, 102), 8, 105), 9, 103), 10, 34), 11, 58), 12, 91), 13, 34), 14, 116), 15, 115), 16, 99), 17, 111), 18, 110), 19, 102), 20, 105), 21, 103), 22, 46), 23, 106), 24, 115), 25, 111), 26, 110), 27, 34), 28, 93), 29, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 30), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 80), 8, 111), 9, 105), 10, 110), 11, 116), 12, 115), 13, 34), 14, 58), 15, 34), 16, 115), 17, 114), 18, 99), 19, 47), 20, 105), 21, 110), 22, 100), 23, 101), 24, 120), 25, 46), 26, 116), 27, 115), 28, 34), 29, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 80), 8, 111), 9, 105), 10, 110), 11, 116), 12, 115), 13, 34), 14, 58), 15, 91), 16, 49), 17, 50), 18, 51), 19, 93), 20, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 80), 8, 111), 9, 105), 10, 110), 11, 116), 12, 115), 13, 34), 14, 58), 15, 91), 16, 34), 17, 34), 18, 93), 19, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 34), 10, 58), 11, 91), 12, 116), 13, 114), 14, 117), 15, 101), 16, 93), 17, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 105), 3, 110), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 86), 10, 101), 11, 114), 12, 115), 13, 105), 14, 111), 15, 110), 16, 34), 17, 58), 18, 34), 19, 116), 20, 114), 21, 117), 22, 101), 23, 34), 24, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 80), 10, 114), 11, 105), 12, 118), 13, 97), 14, 116), 15, 101), 16, 34), 17, 58), 18, 49), 19, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 101), 3, 120), 4, 99), 5, 108), 6, 117), 7, 100), 8, 101), 9, 80), 10, 114), 11, 111), 12, 116), 13, 101), 14, 99), 15, 116), 16, 101), 17, 100), 18, 34), 19, 58), 20, 110), 21, 117), 22, 108), 23, 108), 24, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 101), 3, 110), 4, 116), 5, 114), 6, 121), 7, 80), 8, 111), 9, 105), 10, 110), 11, 116), 12, 115), 13, 34), 14, 58), 15, 91), 16, 91), 17, 93), 18, 93), 19, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 34), 6, 32), 7, 34), 8, 100), 9, 111), 10, 99), 11, 115), 12, 34), 13, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 27), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 34), 6, 58), 7, 34), 8, 100), 9, 111), 10, 99), 11, 115), 12, 34), 13, 32), 14, 34), 15, 110), 16, 97), 17, 109), 18, 101), 19, 34), 20, 58), 21, 34), 22, 97), 23, 112), 24, 105), 25, 34), 26, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 34), 6, 58), 7, 34), 8, 100), 9, 111), 10, 99), 11, 115), 12, 34);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 34), 6, 58), 7, 34), 8, 97), 9, 92), 10, 120), 11, 34), 12, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 111), 3, 117), 4, 116), 5, 34), 6, 58), 7, 34), 8, 97), 9, 1), 10, 98), 11, 34), 12, 125);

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
    4007, 1413762883);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
