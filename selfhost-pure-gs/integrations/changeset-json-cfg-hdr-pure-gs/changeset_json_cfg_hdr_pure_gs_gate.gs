// changeset-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc Changesets .changeset/config.json validator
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
  ((rd(s, 2006) == 9) && (rd(s, 1024) == 99) && (rd(s, 1025) == 104) && (rd(s, 1026) == 97) && (rd(s, 1027) == 110) && (rd(s, 1028) == 103) && (rd(s, 1029) == 101) && (rd(s, 1030) == 108) && (rd(s, 1031) == 111) && (rd(s, 1032) == 103)) ? 1 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 99) && (rd(s, 1025) == 111) && (rd(s, 1026) == 109) && (rd(s, 1027) == 109) && (rd(s, 1028) == 105) && (rd(s, 1029) == 116)) ? 2 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 102) && (rd(s, 1025) == 105) && (rd(s, 1026) == 120) && (rd(s, 1027) == 101) && (rd(s, 1028) == 100)) ? 3 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 108) && (rd(s, 1025) == 105) && (rd(s, 1026) == 110) && (rd(s, 1027) == 107) && (rd(s, 1028) == 101) && (rd(s, 1029) == 100)) ? 4 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 97) && (rd(s, 1025) == 99) && (rd(s, 1026) == 99) && (rd(s, 1027) == 101) && (rd(s, 1028) == 115) && (rd(s, 1029) == 115)) ? 5 :
  ((rd(s, 2006) == 10) && (rd(s, 1024) == 98) && (rd(s, 1025) == 97) && (rd(s, 1026) == 115) && (rd(s, 1027) == 101) && (rd(s, 1028) == 66) && (rd(s, 1029) == 114) && (rd(s, 1030) == 97) && (rd(s, 1031) == 110) && (rd(s, 1032) == 99) && (rd(s, 1033) == 104)) ? 6 :
  ((rd(s, 2006) == 26) && (rd(s, 1024) == 117) && (rd(s, 1025) == 112) && (rd(s, 1026) == 100) && (rd(s, 1027) == 97) && (rd(s, 1028) == 116) && (rd(s, 1029) == 101) && (rd(s, 1030) == 73) && (rd(s, 1031) == 110) && (rd(s, 1032) == 116) && (rd(s, 1033) == 101) && (rd(s, 1034) == 114) && (rd(s, 1035) == 110) && (rd(s, 1036) == 97) && (rd(s, 1037) == 108) && (rd(s, 1038) == 68) && (rd(s, 1039) == 101) && (rd(s, 1040) == 112) && (rd(s, 1041) == 101) && (rd(s, 1042) == 110) && (rd(s, 1043) == 100) && (rd(s, 1044) == 101) && (rd(s, 1045) == 110) && (rd(s, 1046) == 99) && (rd(s, 1047) == 105) && (rd(s, 1048) == 101) && (rd(s, 1049) == 115)) ? 7 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 105) && (rd(s, 1025) == 103) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101)) ? 8 :
  ((rd(s, 2006) == 37) && (rd(s, 1024) == 98) && (rd(s, 1025) == 117) && (rd(s, 1026) == 109) && (rd(s, 1027) == 112) && (rd(s, 1028) == 86) && (rd(s, 1029) == 101) && (rd(s, 1030) == 114) && (rd(s, 1031) == 115) && (rd(s, 1032) == 105) && (rd(s, 1033) == 111) && (rd(s, 1034) == 110) && (rd(s, 1035) == 115) && (rd(s, 1036) == 87) && (rd(s, 1037) == 105) && (rd(s, 1038) == 116) && (rd(s, 1039) == 104) && (rd(s, 1040) == 87) && (rd(s, 1041) == 111) && (rd(s, 1042) == 114) && (rd(s, 1043) == 107) && (rd(s, 1044) == 115) && (rd(s, 1045) == 112) && (rd(s, 1046) == 97) && (rd(s, 1047) == 99) && (rd(s, 1048) == 101) && (rd(s, 1049) == 80) && (rd(s, 1050) == 114) && (rd(s, 1051) == 111) && (rd(s, 1052) == 116) && (rd(s, 1053) == 111) && (rd(s, 1054) == 99) && (rd(s, 1055) == 111) && (rd(s, 1056) == 108) && (rd(s, 1057) == 79) && (rd(s, 1058) == 110) && (rd(s, 1059) == 108) && (rd(s, 1060) == 121)) ? 9 :
  99;

// 1=str, 2=str_arr, 3=bool, 4=bool|str, 5=str[][], 6=access enum, 7=updateInternalDependencies enum
fn val_kind_of(kid:int) -> int =
  (kid == 0) ? 1 :
  (kid == 1) ? 4 :
  (kid == 2) ? 3 :
  ((kid == 3) || (kid == 4)) ? 5 :
  (kid == 5) ? 6 :
  (kid == 6) ? 1 :
  (kid == 7) ? 7 :
  (kid == 8) ? 2 :
  3;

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

fn is_valid_access(s:ints) -> int =
  (((rd(s, 2006) == 10) && (rd(s, 1024) == 114) && (rd(s, 1025) == 101) && (rd(s, 1026) == 115) && (rd(s, 1027) == 116) && (rd(s, 1028) == 114) && (rd(s, 1029) == 105) && (rd(s, 1030) == 99) && (rd(s, 1031) == 116) && (rd(s, 1032) == 101) && (rd(s, 1033) == 100)) || ((rd(s, 2006) == 6) && (rd(s, 1024) == 112) && (rd(s, 1025) == 117) && (rd(s, 1026) == 98) && (rd(s, 1027) == 108) && (rd(s, 1028) == 105) && (rd(s, 1029) == 99))) ? 1 : 0;

fn is_valid_uid(s:ints) -> int =
  (((rd(s, 2006) == 5) && (rd(s, 1024) == 112) && (rd(s, 1025) == 97) && (rd(s, 1026) == 116) && (rd(s, 1027) == 99) && (rd(s, 1028) == 104)) || ((rd(s, 2006) == 5) && (rd(s, 1024) == 109) && (rd(s, 1025) == 105) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114))) ? 1 : 0;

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
  let vk = rd(s, 2009) in
  (sl == 0) ? set_err(s, (in_arr >= 1) ? 15 : 9) :
  (in_arr == 1) ? wr(wr(s, 2004, 9), 2005, 0) :
  (in_arr == 2) ? wr(wr(s, 2004, 13), 2005, 0) :
  ((vk == 6) && (is_valid_access(s) == 0)) ? set_err(s, 20) :
  ((vk == 7) && (is_valid_uid(s) == 0)) ? set_err(s, 21) :
  wr(wr(s, 2004, 7), 2005, 0);

fn step_phase_0(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 123) ? wr(wr(wr(wr(s, 2001, 1), 2003, 1), 2004, 1), 2005, 0) :
  set_err(s, 2);

fn step_phase_1(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 125) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 14)) :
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

fn step_phase_4_arr2(s:ints, c:int) -> ints =
  (c == 91) ? wr(wr(wr(s, 2003, 2), 2004, 10), 2005, 0) :
  set_err(s, 11);

fn step_phase_4_bool(s:ints, c:int) -> ints =
  (c == 116) ? wr(wr(wr(s, 2004, 6), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 6), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4_bool_or_str(s:ints, c:int) -> ints =
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0) :
  (c == 116) ? wr(wr(wr(s, 2004, 6), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 6), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4(s:ints, c:int) -> ints =
  let vk = rd(s, 2009) in
  (is_ws(c) == 1) ? s :
  ((vk == 1) || (vk == 6) || (vk == 7)) ? step_phase_4_str(s, c) :
  (vk == 2) ? step_phase_4_arr(s, c) :
  (vk == 3) ? step_phase_4_bool(s, c) :
  (vk == 4) ? step_phase_4_bool_or_str(s, c) :
  step_phase_4_arr2(s, c);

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
  (c == 125) ? wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 14) :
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
  (is_ws(c) == 1) ? s :
  (c == 93) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : wr(wr(s, 2003, 1), 2004, 7)) :
  (c == 91) ? wr(wr(wr(s, 2003, 3), 2004, 11), 2005, 0) :
  set_err(s, 15);

fn step_phase_11(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 93) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : wr(wr(wr(s, 2003, 2), 2004, 12), 2012, 0)) :
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 2) :
  ((c == 91) || (c == 123)) ? set_err(s, 17) :
  set_err(s, 15);

fn step_phase_12(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 44) ? wr(wr(s, 2004, 10), 2005, 1) :
  (c == 93) ? wr(wr(wr(s, 2003, 1), 2004, 7), 2005, 0) :
  set_err(s, 14);

fn step_phase_13(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 44) ? wr(wr(s, 2004, 11), 2005, 1) :
  (c == 93) ? wr(wr(wr(wr(s, 2003, 2), 2004, 12), 2005, 0), 2012, 0) :
  set_err(s, 14);

fn step_phase_14(s:ints, c:int) -> ints =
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
  (ph == 10) ? step_phase_10(s, c) :
  (ph == 11) ? step_phase_11(s, c) :
  (ph == 12) ? step_phase_12(s, c) :
  (ph == 13) ? step_phase_13(s, c) :
  step_phase_14(s, c);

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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 68), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 104), 13, 116), 14, 116), 15, 112), 16, 115), 17, 58), 18, 47), 19, 47), 20, 117), 21, 110), 22, 112), 23, 107), 24, 103), 25, 46), 26, 99), 27, 111), 28, 109), 29, 47), 30, 64), 31, 99), 32, 104), 33, 97), 34, 110), 35, 103), 36, 101), 37, 115), 38, 101), 39, 116), 40, 115), 41, 47), 42, 99), 43, 111), 44, 110), 45, 102), 46, 105), 47, 103), 48, 64), 49, 51), 50, 46), 51, 48), 52, 46), 53, 48), 54, 47), 55, 115), 56, 99), 57, 104), 58, 101), 59, 109), 60, 97), 61, 46), 62, 106), 63, 115), 64, 111), 65, 110), 66, 34), 67, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 41), 0, 123), 1, 34), 2, 99), 3, 104), 4, 97), 5, 110), 6, 103), 7, 101), 8, 108), 9, 111), 10, 103), 11, 34), 12, 58), 13, 34), 14, 64), 15, 99), 16, 104), 17, 97), 18, 110), 19, 103), 20, 101), 21, 115), 22, 101), 23, 116), 24, 115), 25, 47), 26, 99), 27, 108), 28, 105), 29, 47), 30, 99), 31, 104), 32, 97), 33, 110), 34, 103), 35, 101), 36, 108), 37, 111), 38, 103), 39, 34), 40, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 99), 3, 104), 4, 97), 5, 110), 6, 103), 7, 101), 8, 108), 9, 111), 10, 103), 11, 34), 12, 58), 13, 102), 14, 97), 15, 108), 16, 115), 17, 101), 18, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 109), 6, 105), 7, 116), 8, 34), 9, 58), 10, 102), 11, 97), 12, 108), 13, 115), 14, 101), 15, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 31), 0, 123), 1, 34), 2, 102), 3, 105), 4, 120), 5, 101), 6, 100), 7, 34), 8, 58), 9, 91), 10, 91), 11, 34), 12, 64), 13, 112), 14, 107), 15, 103), 16, 47), 17, 97), 18, 34), 19, 44), 20, 34), 21, 64), 22, 112), 23, 107), 24, 103), 25, 47), 26, 98), 27, 34), 28, 93), 29, 93), 30, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 108), 3, 105), 4, 110), 5, 107), 6, 101), 7, 100), 8, 34), 9, 58), 10, 91), 11, 91), 12, 34), 13, 64), 14, 112), 15, 107), 16, 103), 17, 47), 18, 99), 19, 34), 20, 44), 21, 34), 22, 64), 23, 112), 24, 107), 25, 103), 26, 47), 27, 100), 28, 34), 29, 93), 30, 44), 31, 91), 32, 93), 33, 93), 34, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 97), 3, 99), 4, 99), 5, 101), 6, 115), 7, 115), 8, 34), 9, 58), 10, 34), 11, 114), 12, 101), 13, 115), 14, 116), 15, 114), 16, 105), 17, 99), 18, 116), 19, 101), 20, 100), 21, 34), 22, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 97), 3, 99), 4, 99), 5, 101), 6, 115), 7, 115), 8, 34), 9, 58), 10, 34), 11, 112), 12, 117), 13, 98), 14, 108), 15, 105), 16, 99), 17, 34), 18, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 98), 3, 97), 4, 115), 5, 101), 6, 66), 7, 114), 8, 97), 9, 110), 10, 99), 11, 104), 12, 34), 13, 58), 14, 34), 15, 109), 16, 97), 17, 105), 18, 110), 19, 34), 20, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 38), 0, 123), 1, 34), 2, 117), 3, 112), 4, 100), 5, 97), 6, 116), 7, 101), 8, 73), 9, 110), 10, 116), 11, 101), 12, 114), 13, 110), 14, 97), 15, 108), 16, 68), 17, 101), 18, 112), 19, 101), 20, 110), 21, 100), 22, 101), 23, 110), 24, 99), 25, 105), 26, 101), 27, 115), 28, 34), 29, 58), 30, 34), 31, 112), 32, 97), 33, 116), 34, 99), 35, 104), 36, 34), 37, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 38), 0, 123), 1, 34), 2, 117), 3, 112), 4, 100), 5, 97), 6, 116), 7, 101), 8, 73), 9, 110), 10, 116), 11, 101), 12, 114), 13, 110), 14, 97), 15, 108), 16, 68), 17, 101), 18, 112), 19, 101), 20, 110), 21, 100), 22, 101), 23, 110), 24, 99), 25, 105), 26, 101), 27, 115), 28, 34), 29, 58), 30, 34), 31, 109), 32, 105), 33, 110), 34, 111), 35, 114), 36, 34), 37, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 34), 9, 58), 10, 91), 11, 34), 12, 64), 13, 112), 14, 107), 15, 103), 16, 47), 17, 105), 18, 110), 19, 116), 20, 101), 21, 114), 22, 110), 23, 97), 24, 108), 25, 34), 26, 44), 27, 34), 28, 100), 29, 111), 30, 99), 31, 115), 32, 34), 33, 93), 34, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 46), 0, 123), 1, 34), 2, 98), 3, 117), 4, 109), 5, 112), 6, 86), 7, 101), 8, 114), 9, 115), 10, 105), 11, 111), 12, 110), 13, 115), 14, 87), 15, 105), 16, 116), 17, 104), 18, 87), 19, 111), 20, 114), 21, 107), 22, 115), 23, 112), 24, 97), 25, 99), 26, 101), 27, 80), 28, 114), 29, 111), 30, 116), 31, 111), 32, 99), 33, 111), 34, 108), 35, 79), 36, 110), 37, 108), 38, 121), 39, 34), 40, 58), 41, 116), 42, 114), 43, 117), 44, 101), 45, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 359), 0, 123), 1, 10), 2, 32), 3, 32), 4, 34), 5, 36), 6, 115), 7, 99), 8, 104), 9, 101), 10, 109), 11, 97), 12, 34), 13, 58), 14, 32), 15, 34), 16, 104), 17, 116), 18, 116), 19, 112), 20, 115), 21, 58), 22, 47), 23, 47), 24, 117), 25, 110), 26, 112), 27, 107), 28, 103), 29, 46), 30, 99), 31, 111), 32, 109), 33, 47), 34, 64), 35, 99), 36, 104), 37, 97), 38, 110), 39, 103), 40, 101), 41, 115), 42, 101), 43, 116), 44, 115), 45, 47), 46, 99), 47, 111), 48, 110), 49, 102), 50, 105), 51, 103), 52, 64), 53, 51), 54, 46), 55, 48), 56, 46), 57, 48), 58, 47), 59, 115), 60, 99), 61, 104), 62, 101), 63, 109), 64, 97), 65, 46), 66, 106), 67, 115), 68, 111), 69, 110), 70, 34), 71, 44), 72, 10), 73, 32), 74, 32), 75, 34), 76, 99), 77, 104), 78, 97), 79, 110), 80, 103), 81, 101), 82, 108), 83, 111), 84, 103), 85, 34), 86, 58), 87, 32), 88, 34), 89, 64), 90, 99), 91, 104), 92, 97), 93, 110), 94, 103), 95, 101), 96, 115), 97, 101), 98, 116), 99, 115), 100, 47), 101, 99), 102, 108), 103, 105), 104, 47), 105, 99), 106, 104), 107, 97), 108, 110), 109, 103), 110, 101), 111, 108), 112, 111), 113, 103), 114, 34), 115, 44), 116, 10), 117, 32), 118, 32), 119, 34), 120, 99), 121, 111), 122, 109), 123, 109), 124, 105), 125, 116), 126, 34), 127, 58), 128, 32), 129, 102), 130, 97), 131, 108), 132, 115), 133, 101), 134, 44), 135, 10), 136, 32), 137, 32), 138, 34), 139, 102), 140, 105), 141, 120), 142, 101), 143, 100), 144, 34), 145, 58), 146, 32), 147, 91), 148, 91), 149, 34), 150, 64), 151, 112), 152, 107), 153, 103), 154, 47), 155, 97), 156, 34), 157, 44), 158, 32), 159, 34), 160, 64), 161, 112), 162, 107), 163, 103), 164, 47), 165, 98), 166, 34), 167, 93), 168, 93), 169, 44), 170, 10), 171, 32), 172, 32), 173, 34), 174, 108), 175, 105), 176, 110), 177, 107), 178, 101), 179, 100), 180, 34), 181, 58), 182, 32), 183, 91), 184, 93), 185, 44), 186, 10), 187, 32), 188, 32), 189, 34), 190, 97), 191, 99), 192, 99), 193, 101), 194, 115), 195, 115), 196, 34), 197, 58), 198, 32), 199, 34), 200, 114), 201, 101), 202, 115), 203, 116), 204, 114), 205, 105), 206, 99), 207, 116), 208, 101), 209, 100), 210, 34), 211, 44), 212, 10), 213, 32), 214, 32), 215, 34), 216, 98), 217, 97), 218, 115), 219, 101), 220, 66), 221, 114), 222, 97), 223, 110), 224, 99), 225, 104), 226, 34), 227, 58), 228, 32), 229, 34), 230, 109), 231, 97), 232, 105), 233, 110), 234, 34), 235, 44), 236, 10), 237, 32), 238, 32), 239, 34), 240, 117), 241, 112), 242, 100), 243, 97), 244, 116), 245, 101), 246, 73), 247, 110), 248, 116), 249, 101), 250, 114), 251, 110), 252, 97), 253, 108), 254, 68), 255, 101), 256, 112), 257, 101), 258, 110), 259, 100), 260, 101), 261, 110), 262, 99), 263, 105), 264, 101), 265, 115), 266, 34), 267, 58), 268, 32), 269, 34), 270, 112), 271, 97), 272, 116), 273, 99), 274, 104), 275, 34), 276, 44), 277, 10), 278, 32), 279, 32), 280, 34), 281, 105), 282, 103), 283, 110), 284, 111), 285, 114), 286, 101), 287, 34), 288, 58), 289, 32), 290, 91), 291, 34), 292, 64), 293, 112), 294, 107), 295, 103), 296, 47), 297, 112), 298, 114), 299, 105), 300, 118), 301, 97), 302, 116), 303, 101), 304, 34), 305, 93), 306, 44), 307, 10), 308, 32), 309, 32), 310, 34), 311, 98), 312, 117), 313, 109), 314, 112), 315, 86), 316, 101), 317, 114), 318, 115), 319, 105), 320, 111), 321, 110), 322, 115), 323, 87), 324, 105), 325, 116), 326, 104), 327, 87), 328, 111), 329, 114), 330, 107), 331, 115), 332, 112), 333, 97), 334, 99), 335, 101), 336, 80), 337, 114), 338, 111), 339, 116), 340, 111), 341, 99), 342, 111), 343, 108), 344, 79), 345, 110), 346, 108), 347, 121), 348, 34), 349, 58), 350, 32), 351, 102), 352, 97), 353, 108), 354, 115), 355, 101), 356, 10), 357, 125), 358, 10);

fn load_t16(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t17(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 116), 1, 114), 2, 117), 3, 101);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 123), 1, 125), 2, 123), 3, 125);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 117), 3, 110), 4, 107), 5, 110), 6, 111), 7, 119), 8, 110), 9, 75), 10, 101), 11, 121), 12, 34), 13, 58), 14, 116), 15, 114), 16, 117), 17, 101), 18, 125);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 34), 14, 44), 15, 34), 16, 36), 17, 115), 18, 99), 19, 104), 20, 101), 21, 109), 22, 97), 23, 34), 24, 58), 25, 34), 26, 98), 27, 34), 28, 125);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 41), 0, 123), 1, 34), 2, 97), 3, 99), 4, 99), 5, 101), 6, 115), 7, 115), 8, 34), 9, 58), 10, 34), 11, 112), 12, 117), 13, 98), 14, 108), 15, 105), 16, 99), 17, 34), 18, 44), 19, 34), 20, 97), 21, 99), 22, 99), 23, 101), 24, 115), 25, 115), 26, 34), 27, 58), 28, 34), 29, 114), 30, 101), 31, 115), 32, 116), 33, 114), 34, 105), 35, 99), 36, 116), 37, 101), 38, 100), 39, 34), 40, 125);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 102), 3, 105), 4, 120), 5, 101), 6, 100), 7, 34), 8, 58), 9, 91), 10, 93), 11, 44), 12, 34), 13, 102), 14, 105), 15, 120), 16, 101), 17, 100), 18, 34), 19, 58), 20, 91), 21, 93), 22, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 22), 0, 123), 1, 34), 2, 98), 3, 97), 4, 115), 5, 101), 6, 66), 7, 114), 8, 97), 9, 110), 10, 99), 11, 104), 12, 34), 13, 58), 14, 34), 15, 109), 16, 97), 17, 105), 18, 110), 19, 34), 20, 44), 21, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 34), 9, 58), 10, 91), 11, 34), 12, 97), 13, 34), 14, 44), 15, 93), 16, 44), 17, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 102), 3, 105), 4, 120), 5, 101), 6, 100), 7, 34), 8, 58), 9, 91), 10, 91), 11, 34), 12, 97), 13, 34), 14, 44), 15, 93), 16, 93), 17, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 102), 3, 105), 4, 120), 5, 101), 6, 100), 7, 34), 8, 58), 9, 91), 10, 91), 11, 34), 12, 97), 13, 34), 14, 93), 15, 44), 16, 93), 17, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 97), 3, 99), 4, 99), 5, 101), 6, 115), 7, 115), 8, 34), 9, 58), 10, 34), 11, 112), 12, 114), 13, 105), 14, 118), 15, 97), 16, 116), 17, 101), 18, 34), 19, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 123), 1, 34), 2, 97), 3, 99), 4, 99), 5, 101), 6, 115), 7, 115), 8, 34), 9, 58), 10, 34), 11, 34), 12, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 97), 3, 99), 4, 99), 5, 101), 6, 115), 7, 115), 8, 34), 9, 58), 10, 49), 11, 50), 12, 51), 13, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 38), 0, 123), 1, 34), 2, 117), 3, 112), 4, 100), 5, 97), 6, 116), 7, 101), 8, 73), 9, 110), 10, 116), 11, 101), 12, 114), 13, 110), 14, 97), 15, 108), 16, 68), 17, 101), 18, 112), 19, 101), 20, 110), 21, 100), 22, 101), 23, 110), 24, 99), 25, 105), 26, 101), 27, 115), 28, 34), 29, 58), 30, 34), 31, 109), 32, 97), 33, 106), 34, 111), 35, 114), 36, 34), 37, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 33), 0, 123), 1, 34), 2, 117), 3, 112), 4, 100), 5, 97), 6, 116), 7, 101), 8, 73), 9, 110), 10, 116), 11, 101), 12, 114), 13, 110), 14, 97), 15, 108), 16, 68), 17, 101), 18, 112), 19, 101), 20, 110), 21, 100), 22, 101), 23, 110), 24, 99), 25, 105), 26, 101), 27, 115), 28, 34), 29, 58), 30, 34), 31, 34), 32, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 117), 3, 112), 4, 100), 5, 97), 6, 116), 7, 101), 8, 73), 9, 110), 10, 116), 11, 101), 12, 114), 13, 110), 14, 97), 15, 108), 16, 68), 17, 101), 18, 112), 19, 101), 20, 110), 21, 100), 22, 101), 23, 110), 24, 99), 25, 105), 26, 101), 27, 115), 28, 34), 29, 58), 30, 116), 31, 114), 32, 117), 33, 101), 34, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 99), 3, 104), 4, 97), 5, 110), 6, 103), 7, 101), 8, 108), 9, 111), 10, 103), 11, 34), 12, 58), 13, 49), 14, 50), 15, 51), 16, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 99), 3, 104), 4, 97), 5, 110), 6, 103), 7, 101), 8, 108), 9, 111), 10, 103), 11, 34), 12, 58), 13, 34), 14, 34), 15, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 109), 6, 105), 7, 116), 8, 34), 9, 58), 10, 34), 11, 102), 12, 97), 13, 108), 14, 115), 15, 101), 16, 34), 17, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 98), 3, 97), 4, 115), 5, 101), 6, 66), 7, 114), 8, 97), 9, 110), 10, 99), 11, 104), 12, 34), 13, 58), 14, 34), 15, 34), 16, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 34), 9, 58), 10, 34), 11, 97), 12, 34), 13, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 34), 9, 58), 10, 91), 11, 34), 12, 34), 13, 93), 14, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 102), 3, 105), 4, 120), 5, 101), 6, 100), 7, 34), 8, 58), 9, 91), 10, 34), 11, 97), 12, 34), 13, 93), 14, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 102), 3, 105), 4, 120), 5, 101), 6, 100), 7, 34), 8, 58), 9, 91), 10, 91), 11, 91), 12, 93), 13, 93), 14, 93), 15, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 123), 1, 34), 2, 98), 3, 97), 4, 115), 5, 101), 6, 66), 7, 114), 8, 97), 9, 110), 10, 99), 11, 104), 12, 34), 13, 32), 14, 34), 15, 109), 16, 97), 17, 105), 18, 110), 19, 34), 20, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 98), 3, 97), 4, 115), 5, 101), 6, 66), 7, 114), 8, 97), 9, 110), 10, 99), 11, 104), 12, 34), 13, 58), 14, 34), 15, 97), 16, 92), 17, 120), 18, 34), 19, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 98), 3, 97), 4, 115), 5, 101), 6, 66), 7, 114), 8, 97), 9, 110), 10, 99), 11, 104), 12, 34), 13, 58), 14, 34), 15, 97), 16, 1), 17, 98), 18, 34), 19, 125);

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
    4007, 1129530708);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
