// syncpack-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc Syncpack .syncpackrc.json validator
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
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 115) && (rd(s, 1025) == 111) && (rd(s, 1026) == 117) && (rd(s, 1027) == 114) && (rd(s, 1028) == 99) && (rd(s, 1029) == 101)) ? 1 :
  ((rd(s, 2006) == 15) && (rd(s, 1024) == 100) && (rd(s, 1025) == 101) && (rd(s, 1026) == 112) && (rd(s, 1027) == 101) && (rd(s, 1028) == 110) && (rd(s, 1029) == 100) && (rd(s, 1030) == 101) && (rd(s, 1031) == 110) && (rd(s, 1032) == 99) && (rd(s, 1033) == 121) && (rd(s, 1034) == 84) && (rd(s, 1035) == 121) && (rd(s, 1036) == 112) && (rd(s, 1037) == 101) && (rd(s, 1038) == 115)) ? 2 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 102) && (rd(s, 1025) == 105) && (rd(s, 1026) == 108) && (rd(s, 1027) == 116) && (rd(s, 1028) == 101) && (rd(s, 1029) == 114)) ? 3 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 105) && (rd(s, 1025) == 110) && (rd(s, 1026) == 100) && (rd(s, 1027) == 101) && (rd(s, 1028) == 110) && (rd(s, 1029) == 116)) ? 4 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 115) && (rd(s, 1025) == 111) && (rd(s, 1026) == 114) && (rd(s, 1027) == 116) && (rd(s, 1028) == 65) && (rd(s, 1029) == 122)) ? 5 :
  ((rd(s, 2006) == 9) && (rd(s, 1024) == 115) && (rd(s, 1025) == 111) && (rd(s, 1026) == 114) && (rd(s, 1027) == 116) && (rd(s, 1028) == 70) && (rd(s, 1029) == 105) && (rd(s, 1030) == 114) && (rd(s, 1031) == 115) && (rd(s, 1032) == 116)) ? 6 :
  ((rd(s, 2006) == 12) && (rd(s, 1024) == 115) && (rd(s, 1025) == 111) && (rd(s, 1026) == 114) && (rd(s, 1027) == 116) && (rd(s, 1028) == 80) && (rd(s, 1029) == 97) && (rd(s, 1030) == 99) && (rd(s, 1031) == 107) && (rd(s, 1032) == 97) && (rd(s, 1033) == 103) && (rd(s, 1034) == 101) && (rd(s, 1035) == 115)) ? 7 :
  ((rd(s, 2006) == 4) && (rd(s, 1024) == 112) && (rd(s, 1025) == 114) && (rd(s, 1026) == 111) && (rd(s, 1027) == 100)) ? 8 :
  ((rd(s, 2006) == 3) && (rd(s, 1024) == 100) && (rd(s, 1025) == 101) && (rd(s, 1026) == 118)) ? 9 :
  ((rd(s, 2006) == 4) && (rd(s, 1024) == 112) && (rd(s, 1025) == 101) && (rd(s, 1026) == 101) && (rd(s, 1027) == 114)) ? 10 :
  ((rd(s, 2006) == 11) && (rd(s, 1024) == 114) && (rd(s, 1025) == 101) && (rd(s, 1026) == 115) && (rd(s, 1027) == 111) && (rd(s, 1028) == 108) && (rd(s, 1029) == 117) && (rd(s, 1030) == 116) && (rd(s, 1031) == 105) && (rd(s, 1032) == 111) && (rd(s, 1033) == 110) && (rd(s, 1034) == 115)) ? 11 :
  ((rd(s, 2006) == 9) && (rd(s, 1024) == 111) && (rd(s, 1025) == 118) && (rd(s, 1026) == 101) && (rd(s, 1027) == 114) && (rd(s, 1028) == 114) && (rd(s, 1029) == 105) && (rd(s, 1030) == 100) && (rd(s, 1031) == 101) && (rd(s, 1032) == 115)) ? 12 :
  ((rd(s, 2006) == 9) && (rd(s, 1024) == 119) && (rd(s, 1025) == 111) && (rd(s, 1026) == 114) && (rd(s, 1027) == 107) && (rd(s, 1028) == 115) && (rd(s, 1029) == 112) && (rd(s, 1030) == 97) && (rd(s, 1031) == 99) && (rd(s, 1032) == 101)) ? 13 :
  99;

// 1 = non-empty string, 2 = array of non-empty strings, 3 = boolean
fn val_kind_of(kid:int) -> int =
  ((kid == 1) || (kid == 2) || (kid == 5) || (kid == 6)) ? 2 :
  (kid >= 7) ? 3 :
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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 45), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 115), 21, 121), 22, 110), 23, 99), 24, 112), 25, 97), 26, 99), 27, 107), 28, 46), 29, 105), 30, 111), 31, 47), 32, 115), 33, 99), 34, 104), 35, 101), 36, 109), 37, 97), 38, 46), 39, 106), 40, 115), 41, 111), 42, 110), 43, 34), 44, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 53), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 34), 9, 58), 10, 91), 11, 34), 12, 112), 13, 97), 14, 99), 15, 107), 16, 97), 17, 103), 18, 101), 19, 46), 20, 106), 21, 115), 22, 111), 23, 110), 24, 34), 25, 44), 26, 34), 27, 112), 28, 97), 29, 99), 30, 107), 31, 97), 32, 103), 33, 101), 34, 115), 35, 47), 36, 42), 37, 47), 38, 112), 39, 97), 40, 99), 41, 107), 42, 97), 43, 103), 44, 101), 45, 46), 46, 106), 47, 115), 48, 111), 49, 110), 50, 34), 51, 93), 52, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 41), 0, 123), 1, 34), 2, 100), 3, 101), 4, 112), 5, 101), 6, 110), 7, 100), 8, 101), 9, 110), 10, 99), 11, 121), 12, 84), 13, 121), 14, 112), 15, 101), 16, 115), 17, 34), 18, 58), 19, 91), 20, 34), 21, 112), 22, 114), 23, 111), 24, 100), 25, 34), 26, 44), 27, 34), 28, 100), 29, 101), 30, 118), 31, 34), 32, 44), 33, 34), 34, 112), 35, 101), 36, 101), 37, 114), 38, 34), 39, 93), 40, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 116), 6, 101), 7, 114), 8, 34), 9, 58), 10, 34), 11, 94), 12, 64), 13, 109), 14, 121), 15, 111), 16, 114), 17, 103), 18, 47), 19, 34), 20, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 105), 3, 110), 4, 100), 5, 101), 6, 110), 7, 116), 8, 34), 9, 58), 10, 34), 11, 32), 12, 32), 13, 34), 14, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 45), 0, 123), 1, 34), 2, 115), 3, 111), 4, 114), 5, 116), 6, 65), 7, 122), 8, 34), 9, 58), 10, 91), 11, 34), 12, 100), 13, 101), 14, 112), 15, 101), 16, 110), 17, 100), 18, 101), 19, 110), 20, 99), 21, 105), 22, 101), 23, 115), 24, 34), 25, 44), 26, 34), 27, 100), 28, 101), 29, 118), 30, 68), 31, 101), 32, 112), 33, 101), 34, 110), 35, 100), 36, 101), 37, 110), 38, 99), 39, 105), 40, 101), 41, 115), 42, 34), 43, 93), 44, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 46), 0, 123), 1, 34), 2, 115), 3, 111), 4, 114), 5, 116), 6, 70), 7, 105), 8, 114), 9, 115), 10, 116), 11, 34), 12, 58), 13, 91), 14, 34), 15, 110), 16, 97), 17, 109), 18, 101), 19, 34), 20, 44), 21, 34), 22, 118), 23, 101), 24, 114), 25, 115), 26, 105), 27, 111), 28, 110), 29, 34), 30, 44), 31, 34), 32, 100), 33, 101), 34, 115), 35, 99), 36, 114), 37, 105), 38, 112), 39, 116), 40, 105), 41, 111), 42, 110), 43, 34), 44, 93), 45, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 115), 3, 111), 4, 114), 5, 116), 6, 80), 7, 97), 8, 99), 9, 107), 10, 97), 11, 103), 12, 101), 13, 115), 14, 34), 15, 58), 16, 116), 17, 114), 18, 117), 19, 101), 20, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 112), 3, 114), 4, 111), 5, 100), 6, 34), 7, 58), 8, 116), 9, 114), 10, 117), 11, 101), 12, 44), 13, 34), 14, 100), 15, 101), 16, 118), 17, 34), 18, 58), 19, 102), 20, 97), 21, 108), 22, 115), 23, 101), 24, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 33), 0, 123), 1, 34), 2, 112), 3, 101), 4, 101), 5, 114), 6, 34), 7, 58), 8, 116), 9, 114), 10, 117), 11, 101), 12, 44), 13, 34), 14, 114), 15, 101), 16, 115), 17, 111), 18, 108), 19, 117), 20, 116), 21, 105), 22, 111), 23, 110), 24, 115), 25, 34), 26, 58), 27, 102), 28, 97), 29, 108), 30, 115), 31, 101), 32, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 111), 3, 118), 4, 101), 5, 114), 6, 114), 7, 105), 8, 100), 9, 101), 10, 115), 11, 34), 12, 58), 13, 116), 14, 114), 15, 117), 16, 101), 17, 44), 18, 34), 19, 119), 20, 111), 21, 114), 22, 107), 23, 115), 24, 112), 25, 97), 26, 99), 27, 101), 28, 34), 29, 58), 30, 116), 31, 114), 32, 117), 33, 101), 34, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 61), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 34), 9, 58), 10, 91), 11, 93), 12, 44), 13, 34), 14, 100), 15, 101), 16, 112), 17, 101), 18, 110), 19, 100), 20, 101), 21, 110), 22, 99), 23, 121), 24, 84), 25, 121), 26, 112), 27, 101), 28, 115), 29, 34), 30, 58), 31, 91), 32, 93), 33, 44), 34, 34), 35, 115), 36, 111), 37, 114), 38, 116), 39, 65), 40, 122), 41, 34), 42, 58), 43, 91), 44, 93), 45, 44), 46, 34), 47, 115), 48, 111), 49, 114), 50, 116), 51, 70), 52, 105), 53, 114), 54, 115), 55, 116), 56, 34), 57, 58), 58, 91), 59, 93), 60, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 39), 0, 123), 1, 34), 2, 112), 3, 114), 4, 111), 5, 100), 6, 34), 7, 58), 8, 102), 9, 97), 10, 108), 11, 115), 12, 101), 13, 44), 14, 34), 15, 100), 16, 101), 17, 118), 18, 34), 19, 58), 20, 102), 21, 97), 22, 108), 23, 115), 24, 101), 25, 44), 26, 34), 27, 112), 28, 101), 29, 101), 30, 114), 31, 34), 32, 58), 33, 102), 34, 97), 35, 108), 36, 115), 37, 101), 38, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 116), 6, 101), 7, 114), 8, 34), 9, 58), 10, 34), 11, 46), 12, 42), 13, 34), 14, 44), 15, 34), 16, 105), 17, 110), 18, 100), 19, 101), 20, 110), 21, 116), 22, 34), 23, 58), 24, 34), 25, 92), 26, 116), 27, 34), 28, 125);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 340), 0, 123), 1, 10), 2, 32), 3, 32), 4, 34), 5, 36), 6, 115), 7, 99), 8, 104), 9, 101), 10, 109), 11, 97), 12, 34), 13, 58), 14, 32), 15, 34), 16, 104), 17, 116), 18, 116), 19, 112), 20, 115), 21, 58), 22, 47), 23, 47), 24, 115), 25, 121), 26, 110), 27, 99), 28, 112), 29, 97), 30, 99), 31, 107), 32, 46), 33, 105), 34, 111), 35, 47), 36, 115), 37, 99), 38, 104), 39, 101), 40, 109), 41, 97), 42, 46), 43, 106), 44, 115), 45, 111), 46, 110), 47, 34), 48, 44), 49, 10), 50, 32), 51, 32), 52, 34), 53, 115), 54, 111), 55, 117), 56, 114), 57, 99), 58, 101), 59, 34), 60, 58), 61, 32), 62, 91), 63, 34), 64, 112), 65, 97), 66, 99), 67, 107), 68, 97), 69, 103), 70, 101), 71, 46), 72, 106), 73, 115), 74, 111), 75, 110), 76, 34), 77, 93), 78, 44), 79, 10), 80, 32), 81, 32), 82, 34), 83, 100), 84, 101), 85, 112), 86, 101), 87, 110), 88, 100), 89, 101), 90, 110), 91, 99), 92, 121), 93, 84), 94, 121), 95, 112), 96, 101), 97, 115), 98, 34), 99, 58), 100, 32), 101, 91), 102, 34), 103, 112), 104, 114), 105, 111), 106, 100), 107, 34), 108, 93), 109, 44), 110, 10), 111, 32), 112, 32), 113, 34), 114, 102), 115, 105), 116, 108), 117, 116), 118, 101), 119, 114), 120, 34), 121, 58), 122, 32), 123, 34), 124, 46), 125, 34), 126, 44), 127, 10), 128, 32), 129, 32), 130, 34), 131, 105), 132, 110), 133, 100), 134, 101), 135, 110), 136, 116), 137, 34), 138, 58), 139, 32), 140, 34), 141, 32), 142, 32), 143, 34), 144, 44), 145, 10), 146, 32), 147, 32), 148, 34), 149, 115), 150, 111), 151, 114), 152, 116), 153, 65), 154, 122), 155, 34), 156, 58), 157, 32), 158, 91), 159, 34), 160, 100), 161, 101), 162, 112), 163, 101), 164, 110), 165, 100), 166, 101), 167, 110), 168, 99), 169, 105), 170, 101), 171, 115), 172, 34), 173, 93), 174, 44), 175, 10), 176, 32), 177, 32), 178, 34), 179, 115), 180, 111), 181, 114), 182, 116), 183, 70), 184, 105), 185, 114), 186, 115), 187, 116), 188, 34), 189, 58), 190, 32), 191, 91), 192, 34), 193, 110), 194, 97), 195, 109), 196, 101), 197, 34), 198, 93), 199, 44), 200, 10), 201, 32), 202, 32), 203, 34), 204, 115), 205, 111), 206, 114), 207, 116), 208, 80), 209, 97), 210, 99), 211, 107), 212, 97), 213, 103), 214, 101), 215, 115), 216, 34), 217, 58), 218, 32), 219, 116), 220, 114), 221, 117), 222, 101), 223, 44), 224, 10), 225, 32), 226, 32), 227, 34), 228, 112), 229, 114), 230, 111), 231, 100), 232, 34), 233, 58), 234, 32), 235, 116), 236, 114), 237, 117), 238, 101), 239, 44), 240, 10), 241, 32), 242, 32), 243, 34), 244, 100), 245, 101), 246, 118), 247, 34), 248, 58), 249, 32), 250, 116), 251, 114), 252, 117), 253, 101), 254, 44), 255, 10), 256, 32), 257, 32), 258, 34), 259, 112), 260, 101), 261, 101), 262, 114), 263, 34), 264, 58), 265, 32), 266, 116), 267, 114), 268, 117), 269, 101), 270, 44), 271, 10), 272, 32), 273, 32), 274, 34), 275, 114), 276, 101), 277, 115), 278, 111), 279, 108), 280, 117), 281, 116), 282, 105), 283, 111), 284, 110), 285, 115), 286, 34), 287, 58), 288, 32), 289, 102), 290, 97), 291, 108), 292, 115), 293, 101), 294, 44), 295, 10), 296, 32), 297, 32), 298, 34), 299, 111), 300, 118), 301, 101), 302, 114), 303, 114), 304, 105), 305, 100), 306, 101), 307, 115), 308, 34), 309, 58), 310, 32), 311, 116), 312, 114), 313, 117), 314, 101), 315, 44), 316, 10), 317, 32), 318, 32), 319, 34), 320, 119), 321, 111), 322, 114), 323, 107), 324, 115), 325, 112), 326, 97), 327, 99), 328, 101), 329, 34), 330, 58), 331, 32), 332, 102), 333, 97), 334, 108), 335, 115), 336, 101), 337, 10), 338, 125), 339, 10);

fn load_t17(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(s, 2013, 5), 0, 102), 1, 97), 2, 108), 3, 115), 4, 101);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 123), 1, 125), 2, 123), 3, 125);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 117), 3, 110), 4, 107), 5, 110), 6, 111), 7, 119), 8, 110), 9, 75), 10, 101), 11, 121), 12, 34), 13, 58), 14, 116), 15, 114), 16, 117), 17, 101), 18, 125);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 34), 14, 44), 15, 34), 16, 36), 17, 115), 18, 99), 19, 104), 20, 101), 21, 109), 22, 97), 23, 34), 24, 58), 25, 34), 26, 98), 27, 34), 28, 125);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 31), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 34), 9, 58), 10, 91), 11, 34), 12, 97), 13, 34), 14, 93), 15, 44), 16, 34), 17, 115), 18, 111), 19, 117), 20, 114), 21, 99), 22, 101), 23, 34), 24, 58), 25, 91), 26, 34), 27, 98), 28, 34), 29, 93), 30, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 26), 0, 123), 1, 34), 2, 112), 3, 114), 4, 111), 5, 100), 6, 34), 7, 58), 8, 116), 9, 114), 10, 117), 11, 101), 12, 44), 13, 34), 14, 112), 15, 114), 16, 111), 17, 100), 18, 34), 19, 58), 20, 102), 21, 97), 22, 108), 23, 115), 24, 101), 25, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 119), 3, 111), 4, 114), 5, 107), 6, 115), 7, 112), 8, 97), 9, 99), 10, 101), 11, 34), 12, 58), 13, 116), 14, 114), 15, 117), 16, 101), 17, 44), 18, 34), 19, 119), 20, 111), 21, 114), 22, 107), 23, 115), 24, 112), 25, 97), 26, 99), 27, 101), 28, 34), 29, 58), 30, 116), 31, 114), 32, 117), 33, 101), 34, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 116), 6, 101), 7, 114), 8, 34), 9, 58), 10, 34), 11, 120), 12, 34), 13, 44), 14, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 34), 9, 58), 10, 91), 11, 34), 12, 112), 13, 97), 14, 99), 15, 107), 16, 97), 17, 103), 18, 101), 19, 46), 20, 106), 21, 115), 22, 111), 23, 110), 24, 34), 25, 44), 26, 93), 27, 44), 28, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 28), 0, 123), 1, 34), 2, 115), 3, 111), 4, 114), 5, 116), 6, 65), 7, 122), 8, 34), 9, 58), 10, 91), 11, 34), 12, 100), 13, 101), 14, 112), 15, 101), 16, 110), 17, 100), 18, 101), 19, 110), 20, 99), 21, 105), 22, 101), 23, 115), 24, 34), 25, 44), 26, 93), 27, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 49), 12, 50), 13, 51), 14, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 116), 6, 101), 7, 114), 8, 34), 9, 58), 10, 34), 11, 34), 12, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 105), 3, 110), 4, 100), 5, 101), 6, 110), 7, 116), 8, 34), 9, 58), 10, 50), 11, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 34), 9, 58), 10, 34), 11, 112), 12, 97), 13, 99), 14, 107), 15, 97), 16, 103), 17, 101), 18, 46), 19, 106), 20, 115), 21, 111), 22, 110), 23, 34), 24, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 34), 9, 58), 10, 91), 11, 49), 12, 50), 13, 51), 14, 93), 15, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 24), 0, 123), 1, 34), 2, 100), 3, 101), 4, 112), 5, 101), 6, 110), 7, 100), 8, 101), 9, 110), 10, 99), 11, 121), 12, 84), 13, 121), 14, 112), 15, 101), 16, 115), 17, 34), 18, 58), 19, 91), 20, 34), 21, 34), 22, 93), 23, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 115), 3, 111), 4, 114), 5, 116), 6, 70), 7, 105), 8, 114), 9, 115), 10, 116), 11, 34), 12, 58), 13, 91), 14, 102), 15, 97), 16, 108), 17, 115), 18, 101), 19, 93), 20, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 115), 3, 111), 4, 114), 5, 116), 6, 80), 7, 97), 8, 99), 9, 107), 10, 97), 11, 103), 12, 101), 13, 115), 14, 34), 15, 58), 16, 34), 17, 116), 18, 114), 19, 117), 20, 101), 21, 34), 22, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 9), 0, 123), 1, 34), 2, 100), 3, 101), 4, 118), 5, 34), 6, 58), 7, 49), 8, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 112), 3, 101), 4, 101), 5, 114), 6, 34), 7, 58), 8, 110), 9, 117), 10, 108), 11, 108), 12, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 34), 9, 58), 10, 91), 11, 91), 12, 93), 13, 93), 14, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 116), 6, 101), 7, 114), 8, 34), 9, 32), 10, 34), 11, 120), 12, 34), 13, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 28), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 116), 6, 101), 7, 114), 8, 34), 9, 58), 10, 34), 11, 120), 12, 34), 13, 32), 14, 34), 15, 105), 16, 110), 17, 100), 18, 101), 19, 110), 20, 116), 21, 34), 22, 58), 23, 34), 24, 32), 25, 32), 26, 34), 27, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 116), 6, 101), 7, 114), 8, 34), 9, 58), 10, 34), 11, 97), 12, 92), 13, 120), 14, 34), 15, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 102), 3, 105), 4, 108), 5, 116), 6, 101), 7, 114), 8, 34), 9, 58), 10, 34), 11, 97), 12, 1), 13, 98), 14, 34), 15, 125);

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
    4007, 1398361667);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
