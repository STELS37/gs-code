// lintstaged-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc .lintstagedrc.json validator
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

fn has_dup_key(s:ints, h1:int, h2:int, cnt:int) -> int =
  (((cnt > 0) && (rd(s, 1200) == h1) && (rd(s, 1201) == h2)) ||
  ((cnt > 1) && (rd(s, 1202) == h1) && (rd(s, 1203) == h2)) ||
  ((cnt > 2) && (rd(s, 1204) == h1) && (rd(s, 1205) == h2)) ||
  ((cnt > 3) && (rd(s, 1206) == h1) && (rd(s, 1207) == h2)) ||
  ((cnt > 4) && (rd(s, 1208) == h1) && (rd(s, 1209) == h2)) ||
  ((cnt > 5) && (rd(s, 1210) == h1) && (rd(s, 1211) == h2)) ||
  ((cnt > 6) && (rd(s, 1212) == h1) && (rd(s, 1213) == h2)) ||
  ((cnt > 7) && (rd(s, 1214) == h1) && (rd(s, 1215) == h2)) ||
  ((cnt > 8) && (rd(s, 1216) == h1) && (rd(s, 1217) == h2)) ||
  ((cnt > 9) && (rd(s, 1218) == h1) && (rd(s, 1219) == h2)) ||
  ((cnt > 10) && (rd(s, 1220) == h1) && (rd(s, 1221) == h2)) ||
  ((cnt > 11) && (rd(s, 1222) == h1) && (rd(s, 1223) == h2)) ||
  ((cnt > 12) && (rd(s, 1224) == h1) && (rd(s, 1225) == h2)) ||
  ((cnt > 13) && (rd(s, 1226) == h1) && (rd(s, 1227) == h2)) ||
  ((cnt > 14) && (rd(s, 1228) == h1) && (rd(s, 1229) == h2)) ||
  ((cnt > 15) && (rd(s, 1230) == h1) && (rd(s, 1231) == h2))) ? 1 : 0;

fn store_key_char(s:ints, c:int) -> ints =
  let n = rd(s, 2006) in
  let h1 = ((rd(s, 2016) * 131) + c + 1) % 1000003 in
  let h2 = ((rd(s, 2017) * 137) + c + 3) % 1000033 in
  wr(wr(wr(s, 2006, n + 1), 2016, h1), 2017, h2);

fn finish_top_key(s:ints) -> ints =
  let n = rd(s, 2006) in
  let cnt = rd(s, 2015) in
  let h1 = rd(s, 2016) in
  let h2 = rd(s, 2017) in
  (n == 0) ? set_err(s, 9) :
  (has_dup_key(s, h1, h2, cnt) == 1) ? set_err(s, 8) :
  (cnt >= 16) ? set_err(s, 22) :
  wr(wr(wr(wr(s, 1200 + (cnt * 2), h1), 1201 + (cnt * 2), h2), 2015, cnt + 1), 2004, 3);

fn finish_str_val(s:ints) -> ints =
  let sl = rd(s, 2006) in
  let in_arr = rd(s, 2012) in
  let ac = rd(s, 2018) in
  (sl == 0) ? set_err(s, (in_arr == 1) ? 15 : 9) :
  (in_arr == 1) ? wr(wr(wr(s, 2004, 9), 2005, 0), 2018, ac + 1) :
  wr(wr(s, 2004, 7), 2005, 0);

fn step_phase_0(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 123) ? wr(wr(wr(wr(s, 2001, 1), 2003, 1), 2004, 1), 2005, 0) :
  set_err(s, 2);

fn step_phase_1(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 125) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 10)) :
  (c == 34) ? wr(wr(wr(wr(wr(s, 2004, 2), 2006, 0), 2007, 0), 2016, 7), 2017, 11) :
  set_err(s, 4);

fn step_phase_2(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_key_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? finish_top_key(s) :
  store_key_char(s, c);

fn step_phase_3(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 58) ? wr(s, 2004, 4) :
  set_err(s, 10);

fn step_phase_4(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0) :
  (c == 91) ? wr(wr(wr(wr(wr(s, 2003, 2), 2004, 8), 2005, 0), 2012, 1), 2018, 0) :
  set_err(s, 11);

fn step_phase_5(s:ints, c:int) -> ints =
  let n = rd(s, 2006) in
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(wr(s, 2006, n + 1), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? finish_str_val(s) :
  wr(s, 2006, n + 1);

fn step_phase_7(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 44) ? wr(wr(s, 2004, 1), 2005, 1) :
  (c == 125) ? wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 10) :
  set_err(s, 13);

fn step_phase_8(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 93) ? (
    (rd(s, 2005) == 1) ? set_err(s, 5) :
    (rd(s, 2018) == 0) ? set_err(s, 15) :
    wr(wr(wr(wr(s, 2003, 1), 2004, 7), 2005, 0), 2012, 0)
  ) :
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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s,
    2000, 0), 2001, 0), 2002, 0), 2003, 0), 2004, 0),
    2005, 0), 2006, 0), 2007, 0), 2008, 0), 2009, 0),
    2010, 0), 2011, 0), 2012, 0), 2014, 0), 2015, 0),
    2016, 0), 2017, 0), 2018, 0);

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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 34), 9, 101), 10, 115), 11, 108), 12, 105), 13, 110), 14, 116), 15, 32), 16, 45), 17, 45), 18, 102), 19, 105), 20, 120), 21, 34), 22, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 44), 0, 123), 1, 34), 2, 42), 3, 46), 4, 106), 5, 115), 6, 34), 7, 58), 8, 91), 9, 34), 10, 101), 11, 115), 12, 108), 13, 105), 14, 110), 15, 116), 16, 32), 17, 45), 18, 45), 19, 102), 20, 105), 21, 120), 22, 34), 23, 44), 24, 34), 25, 112), 26, 114), 27, 101), 28, 116), 29, 116), 30, 105), 31, 101), 32, 114), 33, 32), 34, 45), 35, 45), 36, 119), 37, 114), 38, 105), 39, 116), 40, 101), 41, 34), 42, 93), 43, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 43), 0, 123), 1, 34), 2, 42), 3, 42), 4, 47), 5, 42), 6, 46), 7, 123), 8, 116), 9, 115), 10, 44), 11, 116), 12, 115), 13, 120), 14, 125), 15, 34), 16, 58), 17, 91), 18, 34), 19, 116), 20, 115), 21, 99), 22, 32), 23, 45), 24, 45), 25, 110), 26, 111), 27, 69), 28, 109), 29, 105), 30, 116), 31, 34), 32, 44), 33, 34), 34, 101), 35, 115), 36, 108), 37, 105), 38, 110), 39, 116), 40, 34), 41, 93), 42, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 55), 0, 123), 1, 34), 2, 42), 3, 46), 4, 109), 5, 100), 6, 34), 7, 58), 8, 34), 9, 112), 10, 114), 11, 101), 12, 116), 13, 116), 14, 105), 15, 101), 16, 114), 17, 32), 18, 45), 19, 45), 20, 119), 21, 114), 22, 105), 23, 116), 24, 101), 25, 34), 26, 44), 27, 34), 28, 42), 29, 46), 30, 106), 31, 115), 32, 111), 33, 110), 34, 34), 35, 58), 36, 34), 37, 112), 38, 114), 39, 101), 40, 116), 41, 116), 42, 105), 43, 101), 44, 114), 45, 32), 46, 45), 47, 45), 48, 119), 49, 114), 50, 105), 51, 116), 52, 101), 53, 34), 54, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 44), 0, 123), 1, 34), 2, 115), 3, 114), 4, 99), 5, 47), 6, 42), 7, 42), 8, 47), 9, 42), 10, 46), 11, 114), 12, 115), 13, 34), 14, 58), 15, 91), 16, 34), 17, 99), 18, 97), 19, 114), 20, 103), 21, 111), 22, 32), 23, 102), 24, 109), 25, 116), 26, 34), 27, 44), 28, 34), 29, 99), 30, 97), 31, 114), 32, 103), 33, 111), 34, 32), 35, 99), 36, 108), 37, 105), 38, 112), 39, 112), 40, 121), 41, 34), 42, 93), 43, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 42), 3, 46), 4, 99), 5, 115), 6, 115), 7, 34), 8, 58), 9, 91), 10, 34), 11, 115), 12, 116), 13, 121), 14, 108), 15, 101), 16, 108), 17, 105), 18, 110), 19, 116), 20, 32), 21, 45), 22, 45), 23, 102), 24, 105), 25, 120), 26, 34), 27, 93), 28, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 27), 0, 123), 1, 34), 2, 42), 3, 46), 4, 112), 5, 121), 6, 34), 7, 58), 8, 34), 9, 114), 10, 117), 11, 102), 12, 102), 13, 32), 14, 99), 15, 104), 16, 101), 17, 99), 18, 107), 19, 32), 20, 45), 21, 45), 22, 102), 23, 105), 24, 120), 25, 34), 26, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 42), 3, 46), 4, 40), 5, 106), 6, 115), 7, 124), 8, 116), 9, 115), 10, 41), 11, 34), 12, 58), 13, 34), 14, 98), 15, 105), 16, 111), 17, 109), 18, 101), 19, 32), 20, 99), 21, 104), 22, 101), 23, 99), 24, 107), 25, 32), 26, 45), 27, 45), 28, 97), 29, 112), 30, 112), 31, 108), 32, 121), 33, 34), 34, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 38), 0, 123), 1, 34), 2, 112), 3, 97), 4, 99), 5, 107), 6, 97), 7, 103), 8, 101), 9, 46), 10, 106), 11, 115), 12, 111), 13, 110), 14, 34), 15, 58), 16, 91), 17, 34), 18, 115), 19, 111), 20, 114), 21, 116), 22, 45), 23, 112), 24, 97), 25, 99), 26, 107), 27, 97), 28, 103), 29, 101), 30, 45), 31, 106), 32, 115), 33, 111), 34, 110), 35, 34), 36, 93), 37, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 27), 0, 123), 1, 34), 2, 42), 3, 46), 4, 123), 5, 121), 6, 97), 7, 109), 8, 108), 9, 44), 10, 121), 11, 109), 12, 108), 13, 125), 14, 34), 15, 58), 16, 34), 17, 121), 18, 97), 19, 109), 20, 108), 21, 108), 22, 105), 23, 110), 24, 116), 25, 34), 26, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 42), 3, 46), 4, 115), 5, 104), 6, 34), 7, 58), 8, 34), 9, 115), 10, 104), 11, 101), 12, 108), 13, 108), 14, 99), 15, 104), 16, 101), 17, 99), 18, 107), 19, 34), 20, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 45), 0, 123), 1, 34), 2, 97), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 34), 9, 99), 10, 109), 11, 100), 12, 49), 13, 34), 14, 44), 15, 34), 16, 98), 17, 46), 18, 116), 19, 115), 20, 34), 21, 58), 22, 91), 23, 34), 24, 99), 25, 109), 26, 100), 27, 50), 28, 34), 29, 93), 30, 44), 31, 34), 32, 99), 33, 46), 34, 116), 35, 115), 36, 34), 37, 58), 38, 34), 39, 99), 40, 109), 41, 100), 42, 51), 43, 34), 44, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 88), 0, 123), 1, 10), 2, 32), 3, 32), 4, 34), 5, 42), 6, 46), 7, 116), 8, 115), 9, 34), 10, 58), 11, 32), 12, 91), 13, 10), 14, 32), 15, 32), 16, 32), 17, 32), 18, 34), 19, 101), 20, 115), 21, 108), 22, 105), 23, 110), 24, 116), 25, 32), 26, 45), 27, 45), 28, 102), 29, 105), 30, 120), 31, 34), 32, 44), 33, 10), 34, 32), 35, 32), 36, 32), 37, 32), 38, 34), 39, 112), 40, 114), 41, 101), 42, 116), 43, 116), 44, 105), 45, 101), 46, 114), 47, 32), 48, 45), 49, 45), 50, 119), 51, 114), 52, 105), 53, 116), 54, 101), 55, 34), 56, 10), 57, 32), 58, 32), 59, 93), 60, 44), 61, 10), 62, 32), 63, 32), 64, 34), 65, 42), 66, 46), 67, 109), 68, 100), 69, 34), 70, 58), 71, 32), 72, 34), 73, 101), 74, 99), 75, 104), 76, 111), 77, 32), 78, 92), 79, 34), 80, 111), 81, 107), 82, 92), 83, 34), 84, 34), 85, 10), 86, 125), 87, 10);

fn load_t15(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t17(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 116), 1, 114), 2, 117), 3, 101);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 110), 1, 117), 2, 108), 3, 108);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 123), 1, 125), 2, 123), 3, 125);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 34), 3, 58), 4, 34), 5, 101), 6, 115), 7, 108), 8, 105), 9, 110), 10, 116), 11, 34), 12, 125);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 34), 9, 101), 10, 115), 11, 108), 12, 105), 13, 110), 14, 116), 15, 34), 16, 44), 17, 34), 18, 42), 19, 46), 20, 116), 21, 115), 22, 34), 23, 58), 24, 34), 25, 112), 26, 114), 27, 101), 28, 116), 29, 116), 30, 105), 31, 101), 32, 114), 33, 34), 34, 125);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 27), 0, 123), 1, 34), 2, 42), 3, 46), 4, 106), 5, 115), 6, 34), 7, 58), 8, 91), 9, 34), 10, 97), 11, 34), 12, 93), 13, 44), 14, 34), 15, 42), 16, 46), 17, 106), 18, 115), 19, 34), 20, 58), 21, 91), 22, 34), 23, 98), 24, 34), 25, 93), 26, 125);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 34), 9, 101), 10, 115), 11, 108), 12, 105), 13, 110), 14, 116), 15, 34), 16, 44), 17, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 91), 9, 34), 10, 101), 11, 115), 12, 108), 13, 105), 14, 110), 15, 116), 16, 34), 17, 44), 18, 93), 19, 44), 20, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 91), 9, 34), 10, 101), 11, 115), 12, 108), 13, 105), 14, 110), 15, 116), 16, 34), 17, 44), 18, 93), 19, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 11), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 34), 9, 34), 10, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 11), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 91), 9, 93), 10, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 91), 9, 34), 10, 34), 11, 93), 12, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 49), 9, 50), 10, 51), 11, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 116), 9, 114), 10, 117), 11, 101), 12, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 110), 9, 117), 10, 108), 11, 108), 12, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 11), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 123), 9, 125), 10, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 91), 9, 49), 10, 50), 11, 51), 12, 93), 13, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 91), 9, 116), 10, 114), 11, 117), 12, 101), 13, 93), 14, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 91), 9, 91), 10, 93), 11, 93), 12, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 91), 9, 123), 10, 125), 11, 93), 12, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 32), 8, 34), 9, 101), 10, 115), 11, 108), 12, 105), 13, 110), 14, 116), 15, 34), 16, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 34), 9, 97), 10, 34), 11, 32), 12, 34), 13, 42), 14, 46), 15, 106), 16, 115), 17, 34), 18, 58), 19, 34), 20, 98), 21, 34), 22, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 11), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 34), 9, 97), 10, 34);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 91), 9, 34), 10, 97), 11, 34);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 11), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 34), 9, 97), 10, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 34), 9, 97), 10, 92), 11, 120), 12, 34), 13, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 42), 3, 46), 4, 116), 5, 115), 6, 34), 7, 58), 8, 34), 9, 97), 10, 1), 11, 98), 12, 34), 13, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(s, 2013, 3), 0, 123), 1, 7), 2, 125);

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
    4007, 1280529479);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
