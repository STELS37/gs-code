// lerna-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc Lerna lerna.json validator
// Strictly linear s:ints, flat iterate(), no bit-31 shifts, no nested ints_set in ternaries.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int =
  ((c == 32) || (c == 9) || (c == 10) || (c == 13)) ? 1 : 0;

fn is_digit(c:int) -> int =
  ((c >= 48) && (c <= 57)) ? 1 : 0;

fn is_alnum(c:int) -> int =
  ((is_digit(c) == 1) || ((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;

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
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 118) && (rd(s, 1025) == 101) && (rd(s, 1026) == 114) && (rd(s, 1027) == 115) && (rd(s, 1028) == 105) && (rd(s, 1029) == 111) && (rd(s, 1030) == 110)) ? 1 :
  ((rd(s, 2006) == 8) && (rd(s, 1024) == 112) && (rd(s, 1025) == 97) && (rd(s, 1026) == 99) && (rd(s, 1027) == 107) && (rd(s, 1028) == 97) && (rd(s, 1029) == 103) && (rd(s, 1030) == 101) && (rd(s, 1031) == 115)) ? 2 :
  ((rd(s, 2006) == 9) && (rd(s, 1024) == 110) && (rd(s, 1025) == 112) && (rd(s, 1026) == 109) && (rd(s, 1027) == 67) && (rd(s, 1028) == 108) && (rd(s, 1029) == 105) && (rd(s, 1030) == 101) && (rd(s, 1031) == 110) && (rd(s, 1032) == 116)) ? 3 :
  ((rd(s, 2006) == 13) && (rd(s, 1024) == 117) && (rd(s, 1025) == 115) && (rd(s, 1026) == 101) && (rd(s, 1027) == 87) && (rd(s, 1028) == 111) && (rd(s, 1029) == 114) && (rd(s, 1030) == 107) && (rd(s, 1031) == 115) && (rd(s, 1032) == 112) && (rd(s, 1033) == 97) && (rd(s, 1034) == 99) && (rd(s, 1035) == 101) && (rd(s, 1036) == 115)) ? 4 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 117) && (rd(s, 1025) == 115) && (rd(s, 1026) == 101) && (rd(s, 1027) == 78) && (rd(s, 1028) == 120)) ? 5 :
  ((rd(s, 2006) == 13) && (rd(s, 1024) == 105) && (rd(s, 1025) == 103) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101) && (rd(s, 1030) == 67) && (rd(s, 1031) == 104) && (rd(s, 1032) == 97) && (rd(s, 1033) == 110) && (rd(s, 1034) == 103) && (rd(s, 1035) == 101) && (rd(s, 1036) == 115)) ? 6 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 99) && (rd(s, 1025) == 111) && (rd(s, 1026) == 109) && (rd(s, 1027) == 109) && (rd(s, 1028) == 97) && (rd(s, 1029) == 110) && (rd(s, 1030) == 100)) ? 7 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 115) && (rd(s, 1025) == 116) && (rd(s, 1026) == 114) && (rd(s, 1027) == 101) && (rd(s, 1028) == 97) && (rd(s, 1029) == 109)) ? 8 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 104) && (rd(s, 1025) == 111) && (rd(s, 1026) == 105) && (rd(s, 1027) == 115) && (rd(s, 1028) == 116)) ? 9 :
  99;

// 1=str, 2=str_arr, 3=bool, 4=obj (command), 5=version ("independent"|semver), 6=npmClient enum
fn val_kind_of(kid:int) -> int =
  (kid == 0) ? 1 :
  (kid == 1) ? 5 :
  ((kid == 2) || (kid == 6)) ? 2 :
  (kid == 3) ? 6 :
  (kid == 7) ? 4 :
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

fn is_independent(s:ints) -> int =
  ((rd(s, 2006) == 11) && (rd(s, 1024) == 105) && (rd(s, 1025) == 110) && (rd(s, 1026) == 100) && (rd(s, 1027) == 101) && (rd(s, 1028) == 112) && (rd(s, 1029) == 101) && (rd(s, 1030) == 110) && (rd(s, 1031) == 100) && (rd(s, 1032) == 101) && (rd(s, 1033) == 110) && (rd(s, 1034) == 116)) ? 1 : 0;

fn is_valid_npm_client(s:ints) -> int =
  (((rd(s, 2006) == 3) && (rd(s, 1024) == 110) && (rd(s, 1025) == 112) && (rd(s, 1026) == 109)) || ((rd(s, 2006) == 4) && (rd(s, 1024) == 121) && (rd(s, 1025) == 97) && (rd(s, 1026) == 114) && (rd(s, 1027) == 110)) || ((rd(s, 2006) == 4) && (rd(s, 1024) == 112) && (rd(s, 1025) == 110) && (rd(s, 1026) == 112) && (rd(s, 1027) == 109)) || ((rd(s, 2006) == 3) && (rd(s, 1024) == 98) && (rd(s, 1025) == 117) && (rd(s, 1026) == 110))) ? 1 : 0;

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

fn update_semver(s:ints, c:int) -> ints =
  let sp = rd(s, 2015) in
  let dg = is_digit(c) in
  let an = is_alnum(c) in
  (sp == 99) ? s :
  (sp == 0) ? ((dg == 1) ? wr(s, 2015, 1) : wr(s, 2015, 99)) :
  (sp == 1) ? ((dg == 1) ? s : ((c == 46) ? wr(s, 2015, 2) : wr(s, 2015, 99))) :
  (sp == 2) ? ((dg == 1) ? wr(s, 2015, 3) : wr(s, 2015, 99)) :
  (sp == 3) ? ((dg == 1) ? s : ((c == 46) ? wr(s, 2015, 4) : wr(s, 2015, 99))) :
  (sp == 4) ? ((dg == 1) ? wr(s, 2015, 5) : wr(s, 2015, 99)) :
  (sp == 5) ? (
    (dg == 1) ? s :
    (c == 45) ? wr(wr(s, 2015, 6), 2016, 1) :
    (c == 43) ? wr(wr(s, 2015, 7), 2016, 1) :
    wr(s, 2015, 99)
  ) :
  (sp == 6) ? (
    ((an == 1) || (c == 45)) ? wr(s, 2016, 0) :
    ((c == 46) || (c == 43)) ? wr(s, 2016, 1) :
    wr(s, 2015, 99)
  ) :
  (sp == 7) ? (
    ((an == 1) || (c == 45)) ? wr(s, 2016, 0) :
    (c == 46) ? wr(s, 2016, 1) :
    wr(s, 2015, 99)
  ) :
  s;

fn store_val_char(s:ints, c:int) -> ints =
  let vk = rd(s, 2009) in
  let in_arr = rd(s, 2012) in
  ((in_arr == 0) && (vk == 5)) ? update_semver(store_str_char(s, c), c) :
  store_str_char(s, c);

fn finish_top_key(s:ints) -> ints =
  let kid = key_id_of(s) in
  let mask = rd(s, 2008) in
  (kid == 99) ? set_err(s, 7) :
  (bit_set(mask, kid) == 1) ? set_err(s, 8) :
  wr(wr(wr(wr(s, 2008, mask + key_bit_of(kid)), 2009, val_kind_of(kid)), 2014, kid), 2004, 3);

fn is_valid_version(s:ints) -> int =
  let sp = rd(s, 2015) in
  let sn = rd(s, 2016) in
  ((is_independent(s) == 1) || ((sp >= 5) && (sp != 99) && (sn == 0))) ? 1 : 0;

fn finish_str_val(s:ints) -> ints =
  let sl = rd(s, 2006) in
  let in_arr = rd(s, 2012) in
  let vk = rd(s, 2009) in
  (sl == 0) ? set_err(s, (in_arr == 1) ? 15 : 9) :
  (in_arr == 1) ? wr(wr(s, 2004, 9), 2005, 0) :
  ((vk == 5) && (is_valid_version(s) == 0)) ? set_err(s, 20) :
  ((vk == 6) && (is_valid_npm_client(s) == 0)) ? set_err(s, 21) :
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
  (c == 34) ? wr(wr(wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0), 2015, 0), 2016, 0) :
  set_err(s, 11);

fn step_phase_4_arr(s:ints, c:int) -> ints =
  (c == 91) ? wr(wr(wr(wr(s, 2003, 2), 2004, 8), 2005, 0), 2012, 1) :
  set_err(s, 11);

fn step_phase_4_bool(s:ints, c:int) -> ints =
  (c == 116) ? wr(wr(wr(s, 2004, 6), 2010, 1), 2011, 1) :
  (c == 102) ? wr(wr(wr(s, 2004, 6), 2010, 2), 2011, 1) :
  set_err(s, 11);

fn step_phase_4_obj(s:ints, c:int) -> ints =
  (c == 123) ? push_stack(wr(wr(s, 2004, 10), 2005, 0), 2) :
  set_err(s, 11);

fn step_phase_4(s:ints, c:int) -> ints =
  let vk = rd(s, 2009) in
  (is_ws(c) == 1) ? s :
  ((vk == 1) || (vk == 5) || (vk == 6)) ? step_phase_4_str(s, c) :
  (vk == 2) ? step_phase_4_arr(s, c) :
  (vk == 3) ? step_phase_4_bool(s, c) :
  step_phase_4_obj(s, c);

fn step_phase_5(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_val_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? finish_str_val(s) :
  store_val_char(s, c);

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
  (c == 125) ? wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 19) :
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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s,
    2000, 0), 2001, 0), 2002, 0), 2003, 0), 2004, 0),
    2005, 0), 2006, 0), 2007, 0), 2008, 0), 2009, 0),
    2010, 0), 2011, 0), 2012, 0), 2014, 0), 2015, 0), 2016, 0);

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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 58), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 110), 13, 111), 14, 100), 15, 101), 16, 95), 17, 109), 18, 111), 19, 100), 20, 117), 21, 108), 22, 101), 23, 115), 24, 47), 25, 108), 26, 101), 27, 114), 28, 110), 29, 97), 30, 47), 31, 115), 32, 99), 33, 104), 34, 101), 35, 109), 36, 97), 37, 115), 38, 47), 39, 108), 40, 101), 41, 114), 42, 110), 43, 97), 44, 45), 45, 115), 46, 99), 47, 104), 48, 101), 49, 109), 50, 97), 51, 46), 52, 106), 53, 115), 54, 111), 55, 110), 56, 34), 57, 125);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 58), 11, 34), 12, 105), 13, 110), 14, 100), 15, 101), 16, 112), 17, 101), 18, 110), 19, 100), 20, 101), 21, 110), 22, 116), 23, 34), 24, 125);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 58), 11, 34), 12, 56), 13, 46), 14, 49), 15, 46), 16, 50), 17, 34), 18, 125);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 58), 11, 34), 12, 50), 13, 46), 14, 48), 15, 46), 16, 48), 17, 45), 18, 97), 19, 108), 20, 112), 21, 104), 22, 97), 23, 46), 24, 49), 25, 43), 26, 98), 27, 117), 28, 105), 29, 108), 30, 100), 31, 46), 32, 55), 33, 34), 34, 125);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 36), 0, 123), 1, 34), 2, 112), 3, 97), 4, 99), 5, 107), 6, 97), 7, 103), 8, 101), 9, 115), 10, 34), 11, 58), 12, 91), 13, 34), 14, 112), 15, 97), 16, 99), 17, 107), 18, 97), 19, 103), 20, 101), 21, 115), 22, 47), 23, 42), 24, 34), 25, 44), 26, 34), 27, 97), 28, 112), 29, 112), 30, 115), 31, 47), 32, 42), 33, 34), 34, 93), 35, 125);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 110), 3, 112), 4, 109), 5, 67), 6, 108), 7, 105), 8, 101), 9, 110), 10, 116), 11, 34), 12, 58), 13, 34), 14, 110), 15, 112), 16, 109), 17, 34), 18, 125);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 110), 3, 112), 4, 109), 5, 67), 6, 108), 7, 105), 8, 101), 9, 110), 10, 116), 11, 34), 12, 58), 13, 34), 14, 121), 15, 97), 16, 114), 17, 110), 18, 34), 19, 125);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 110), 3, 112), 4, 109), 5, 67), 6, 108), 7, 105), 8, 101), 9, 110), 10, 116), 11, 34), 12, 58), 13, 34), 14, 112), 15, 110), 16, 112), 17, 109), 18, 34), 19, 125);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 110), 3, 112), 4, 109), 5, 67), 6, 108), 7, 105), 8, 101), 9, 110), 10, 116), 11, 34), 12, 58), 13, 34), 14, 98), 15, 117), 16, 110), 17, 34), 18, 125);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 35), 0, 123), 1, 34), 2, 117), 3, 115), 4, 101), 5, 87), 6, 111), 7, 114), 8, 107), 9, 115), 10, 112), 11, 97), 12, 99), 13, 101), 14, 115), 15, 34), 16, 58), 17, 116), 18, 114), 19, 117), 20, 101), 21, 44), 22, 34), 23, 117), 24, 115), 25, 101), 26, 78), 27, 120), 28, 34), 29, 58), 30, 116), 31, 114), 32, 117), 33, 101), 34, 125);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 42), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 67), 9, 104), 10, 97), 11, 110), 12, 103), 13, 101), 14, 115), 15, 34), 16, 58), 17, 91), 18, 34), 19, 42), 20, 42), 21, 47), 22, 42), 23, 46), 24, 109), 25, 100), 26, 34), 27, 44), 28, 34), 29, 42), 30, 42), 31, 47), 32, 116), 33, 101), 34, 115), 35, 116), 36, 47), 37, 42), 38, 42), 39, 34), 40, 93), 41, 125);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 88), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 109), 6, 97), 7, 110), 8, 100), 9, 34), 10, 58), 11, 123), 12, 34), 13, 112), 14, 117), 15, 98), 16, 108), 17, 105), 18, 115), 19, 104), 20, 34), 21, 58), 22, 123), 23, 34), 24, 99), 25, 111), 26, 110), 27, 118), 28, 101), 29, 110), 30, 116), 31, 105), 32, 111), 33, 110), 34, 97), 35, 108), 36, 67), 37, 111), 38, 109), 39, 109), 40, 105), 41, 116), 42, 115), 43, 34), 44, 58), 45, 116), 46, 114), 47, 117), 48, 101), 49, 44), 50, 34), 51, 109), 52, 101), 53, 115), 54, 115), 55, 97), 56, 103), 57, 101), 58, 34), 59, 58), 60, 34), 61, 99), 62, 104), 63, 111), 64, 114), 65, 101), 66, 40), 67, 114), 68, 101), 69, 108), 70, 101), 71, 97), 72, 115), 73, 101), 74, 41), 75, 58), 76, 32), 77, 112), 78, 117), 79, 98), 80, 108), 81, 105), 82, 115), 83, 104), 84, 34), 85, 125), 86, 125), 87, 125);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 115), 3, 116), 4, 114), 5, 101), 6, 97), 7, 109), 8, 34), 9, 58), 10, 116), 11, 114), 12, 117), 13, 101), 14, 44), 15, 34), 16, 104), 17, 111), 18, 105), 19, 115), 20, 116), 21, 34), 22, 58), 23, 102), 24, 97), 25, 108), 26, 115), 27, 101), 28, 125);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 315), 0, 123), 1, 10), 2, 32), 3, 32), 4, 34), 5, 36), 6, 115), 7, 99), 8, 104), 9, 101), 10, 109), 11, 97), 12, 34), 13, 58), 14, 32), 15, 34), 16, 110), 17, 111), 18, 100), 19, 101), 20, 95), 21, 109), 22, 111), 23, 100), 24, 117), 25, 108), 26, 101), 27, 115), 28, 47), 29, 108), 30, 101), 31, 114), 32, 110), 33, 97), 34, 47), 35, 115), 36, 99), 37, 104), 38, 101), 39, 109), 40, 97), 41, 115), 42, 47), 43, 108), 44, 101), 45, 114), 46, 110), 47, 97), 48, 45), 49, 115), 50, 99), 51, 104), 52, 101), 53, 109), 54, 97), 55, 46), 56, 106), 57, 115), 58, 111), 59, 110), 60, 34), 61, 44), 62, 10), 63, 32), 64, 32), 65, 34), 66, 118), 67, 101), 68, 114), 69, 115), 70, 105), 71, 111), 72, 110), 73, 34), 74, 58), 75, 32), 76, 34), 77, 49), 78, 46), 79, 50), 80, 46), 81, 51), 82, 34), 83, 44), 84, 10), 85, 32), 86, 32), 87, 34), 88, 112), 89, 97), 90, 99), 91, 107), 92, 97), 93, 103), 94, 101), 95, 115), 96, 34), 97, 58), 98, 32), 99, 91), 100, 34), 101, 112), 102, 97), 103, 99), 104, 107), 105, 97), 106, 103), 107, 101), 108, 115), 109, 47), 110, 42), 111, 34), 112, 93), 113, 44), 114, 10), 115, 32), 116, 32), 117, 34), 118, 110), 119, 112), 120, 109), 121, 67), 122, 108), 123, 105), 124, 101), 125, 110), 126, 116), 127, 34), 128, 58), 129, 32), 130, 34), 131, 112), 132, 110), 133, 112), 134, 109), 135, 34), 136, 44), 137, 10), 138, 32), 139, 32), 140, 34), 141, 117), 142, 115), 143, 101), 144, 87), 145, 111), 146, 114), 147, 107), 148, 115), 149, 112), 150, 97), 151, 99), 152, 101), 153, 115), 154, 34), 155, 58), 156, 32), 157, 116), 158, 114), 159, 117), 160, 101), 161, 44), 162, 10), 163, 32), 164, 32), 165, 34), 166, 117), 167, 115), 168, 101), 169, 78), 170, 120), 171, 34), 172, 58), 173, 32), 174, 116), 175, 114), 176, 117), 177, 101), 178, 44), 179, 10), 180, 32), 181, 32), 182, 34), 183, 105), 184, 103), 185, 110), 186, 111), 187, 114), 188, 101), 189, 67), 190, 104), 191, 97), 192, 110), 193, 103), 194, 101), 195, 115), 196, 34), 197, 58), 198, 32), 199, 91), 200, 34), 201, 42), 202, 42), 203, 47), 204, 42), 205, 46), 206, 109), 207, 100), 208, 34), 209, 93), 210, 44), 211, 10), 212, 32), 213, 32), 214, 34), 215, 99), 216, 111), 217, 109), 218, 109), 219, 97), 220, 110), 221, 100), 222, 34), 223, 58), 224, 32), 225, 123), 226, 34), 227, 118), 228, 101), 229, 114), 230, 115), 231, 105), 232, 111), 233, 110), 234, 34), 235, 58), 236, 32), 237, 123), 238, 34), 239, 97), 240, 108), 241, 108), 242, 111), 243, 119), 244, 66), 245, 114), 246, 97), 247, 110), 248, 99), 249, 104), 250, 34), 251, 58), 252, 32), 253, 34), 254, 109), 255, 97), 256, 105), 257, 110), 258, 34), 259, 44), 260, 32), 261, 34), 262, 114), 263, 101), 264, 116), 265, 114), 266, 105), 267, 101), 268, 115), 269, 34), 270, 58), 271, 32), 272, 50), 273, 125), 274, 125), 275, 44), 276, 10), 277, 32), 278, 32), 279, 34), 280, 115), 281, 116), 282, 114), 283, 101), 284, 97), 285, 109), 286, 34), 287, 58), 288, 32), 289, 102), 290, 97), 291, 108), 292, 115), 293, 101), 294, 44), 295, 10), 296, 32), 297, 32), 298, 34), 299, 104), 300, 111), 301, 105), 302, 115), 303, 116), 304, 34), 305, 58), 306, 32), 307, 102), 308, 97), 309, 108), 310, 115), 311, 101), 312, 10), 313, 125), 314, 10);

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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 37), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 58), 11, 34), 12, 49), 13, 46), 14, 48), 15, 46), 16, 48), 17, 34), 18, 44), 19, 34), 20, 118), 21, 101), 22, 114), 23, 115), 24, 105), 25, 111), 26, 110), 27, 34), 28, 58), 29, 34), 30, 50), 31, 46), 32, 48), 33, 46), 34, 48), 35, 34), 36, 125);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 38), 0, 123), 1, 34), 2, 110), 3, 112), 4, 109), 5, 67), 6, 108), 7, 105), 8, 101), 9, 110), 10, 116), 11, 34), 12, 58), 13, 34), 14, 110), 15, 112), 16, 109), 17, 34), 18, 44), 19, 34), 20, 110), 21, 112), 22, 109), 23, 67), 24, 108), 25, 105), 26, 101), 27, 110), 28, 116), 29, 34), 30, 58), 31, 34), 32, 112), 33, 110), 34, 112), 35, 109), 36, 34), 37, 125);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 28), 0, 123), 1, 34), 2, 117), 3, 115), 4, 101), 5, 78), 6, 120), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 44), 14, 34), 15, 117), 16, 115), 17, 101), 18, 78), 19, 120), 20, 34), 21, 58), 22, 102), 23, 97), 24, 108), 25, 115), 26, 101), 27, 125);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 58), 11, 34), 12, 49), 13, 46), 14, 48), 15, 46), 16, 48), 17, 34), 18, 44), 19, 125);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 29), 0, 123), 1, 34), 2, 112), 3, 97), 4, 99), 5, 107), 6, 97), 7, 103), 8, 101), 9, 115), 10, 34), 11, 58), 12, 91), 13, 34), 14, 112), 15, 97), 16, 99), 17, 107), 18, 97), 19, 103), 20, 101), 21, 115), 22, 47), 23, 42), 24, 34), 25, 44), 26, 93), 27, 44), 28, 125);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 27), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 109), 6, 97), 7, 110), 8, 100), 9, 34), 10, 58), 11, 123), 12, 34), 13, 112), 14, 117), 15, 98), 16, 108), 17, 105), 18, 115), 19, 104), 20, 34), 21, 58), 22, 123), 23, 125), 24, 44), 25, 125), 26, 125);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 58), 11, 34), 12, 34), 13, 125);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 58), 11, 34), 12, 49), 13, 46), 14, 50), 15, 34), 16, 125);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 58), 11, 34), 12, 118), 13, 49), 14, 46), 15, 50), 16, 46), 17, 51), 18, 34), 19, 125);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 58), 11, 34), 12, 108), 13, 97), 14, 116), 15, 101), 16, 115), 17, 116), 18, 34), 19, 125);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 58), 11, 49), 12, 50), 13, 51), 14, 125);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 123), 1, 34), 2, 110), 3, 112), 4, 109), 5, 67), 6, 108), 7, 105), 8, 101), 9, 110), 10, 116), 11, 34), 12, 58), 13, 34), 14, 99), 15, 110), 16, 112), 17, 109), 18, 34), 19, 125);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 123), 1, 34), 2, 110), 3, 112), 4, 109), 5, 67), 6, 108), 7, 105), 8, 101), 9, 110), 10, 116), 11, 34), 12, 58), 13, 34), 14, 34), 15, 125);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 123), 1, 34), 2, 112), 3, 97), 4, 99), 5, 107), 6, 97), 7, 103), 8, 101), 9, 115), 10, 34), 11, 58), 12, 34), 13, 112), 14, 97), 15, 99), 16, 107), 17, 97), 18, 103), 19, 101), 20, 115), 21, 47), 22, 42), 23, 34), 24, 125);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 112), 3, 97), 4, 99), 5, 107), 6, 97), 7, 103), 8, 101), 9, 115), 10, 34), 11, 58), 12, 91), 13, 34), 14, 34), 15, 93), 16, 125);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 23), 0, 123), 1, 34), 2, 105), 3, 103), 4, 110), 5, 111), 6, 114), 7, 101), 8, 67), 9, 104), 10, 97), 11, 110), 12, 103), 13, 101), 14, 115), 15, 34), 16, 58), 17, 91), 18, 49), 19, 50), 20, 51), 21, 93), 22, 125);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 24), 0, 123), 1, 34), 2, 117), 3, 115), 4, 101), 5, 87), 6, 111), 7, 114), 8, 107), 9, 115), 10, 112), 11, 97), 12, 99), 13, 101), 14, 115), 15, 34), 16, 58), 17, 34), 18, 116), 19, 114), 20, 117), 21, 101), 22, 34), 23, 125);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 123), 1, 34), 2, 115), 3, 116), 4, 114), 5, 101), 6, 97), 7, 109), 8, 34), 9, 58), 10, 49), 11, 125);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 109), 6, 97), 7, 110), 8, 100), 9, 34), 10, 58), 11, 91), 12, 93), 13, 125);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 44), 0, 123), 1, 34), 2, 99), 3, 111), 4, 109), 5, 109), 6, 97), 7, 110), 8, 100), 9, 34), 10, 58), 11, 123), 12, 34), 13, 97), 14, 34), 15, 58), 16, 123), 17, 34), 18, 98), 19, 34), 20, 58), 21, 123), 22, 34), 23, 99), 24, 34), 25, 58), 26, 123), 27, 34), 28, 100), 29, 34), 30, 58), 31, 123), 32, 34), 33, 101), 34, 34), 35, 58), 36, 123), 37, 125), 38, 125), 39, 125), 40, 125), 41, 125), 42, 125), 43, 125);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 123), 1, 34), 2, 118), 3, 101), 4, 114), 5, 115), 6, 105), 7, 111), 8, 110), 9, 34), 10, 32), 11, 34), 12, 49), 13, 46), 14, 48), 15, 46), 16, 48), 17, 34), 18, 125);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 92), 14, 120), 15, 34), 16, 125);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 17), 0, 123), 1, 34), 2, 36), 3, 115), 4, 99), 5, 104), 6, 101), 7, 109), 8, 97), 9, 34), 10, 58), 11, 34), 12, 97), 13, 1), 14, 98), 15, 34), 16, 125);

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
    4007, 1280462401);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
