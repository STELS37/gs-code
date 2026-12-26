// size-limit-json-cfg-hdr-pure-gs: standalone pure-GS zero-libc .size-limit.json validator
// Root is a strict JSON array of entry objects; duplicate-key mask resets per entry.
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
  ((rd(s, 2006) == 4) && (rd(s, 1024) == 110) && (rd(s, 1025) == 97) && (rd(s, 1026) == 109) && (rd(s, 1027) == 101)) ? 0 :
  ((rd(s, 2006) == 4) && (rd(s, 1024) == 112) && (rd(s, 1025) == 97) && (rd(s, 1026) == 116) && (rd(s, 1027) == 104)) ? 1 :
  ((rd(s, 2006) == 5) && (rd(s, 1024) == 108) && (rd(s, 1025) == 105) && (rd(s, 1026) == 109) && (rd(s, 1027) == 105) && (rd(s, 1028) == 116)) ? 2 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 105) && (rd(s, 1025) == 109) && (rd(s, 1026) == 112) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 116)) ? 3 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 105) && (rd(s, 1025) == 103) && (rd(s, 1026) == 110) && (rd(s, 1027) == 111) && (rd(s, 1028) == 114) && (rd(s, 1029) == 101)) ? 4 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 114) && (rd(s, 1025) == 117) && (rd(s, 1026) == 110) && (rd(s, 1027) == 110) && (rd(s, 1028) == 105) && (rd(s, 1029) == 110) && (rd(s, 1030) == 103)) ? 5 :
  ((rd(s, 2006) == 4) && (rd(s, 1024) == 103) && (rd(s, 1025) == 122) && (rd(s, 1026) == 105) && (rd(s, 1027) == 112)) ? 6 :
  ((rd(s, 2006) == 6) && (rd(s, 1024) == 98) && (rd(s, 1025) == 114) && (rd(s, 1026) == 111) && (rd(s, 1027) == 116) && (rd(s, 1028) == 108) && (rd(s, 1029) == 105)) ? 7 :
  ((rd(s, 2006) == 7) && (rd(s, 1024) == 119) && (rd(s, 1025) == 101) && (rd(s, 1026) == 98) && (rd(s, 1027) == 112) && (rd(s, 1028) == 97) && (rd(s, 1029) == 99) && (rd(s, 1030) == 107)) ? 8 :
  ((rd(s, 2006) == 19) && (rd(s, 1024) == 109) && (rd(s, 1025) == 111) && (rd(s, 1026) == 100) && (rd(s, 1027) == 105) && (rd(s, 1028) == 102) && (rd(s, 1029) == 121) && (rd(s, 1030) == 87) && (rd(s, 1031) == 101) && (rd(s, 1032) == 98) && (rd(s, 1033) == 112) && (rd(s, 1034) == 97) && (rd(s, 1035) == 99) && (rd(s, 1036) == 107) && (rd(s, 1037) == 67) && (rd(s, 1038) == 111) && (rd(s, 1039) == 110) && (rd(s, 1040) == 102) && (rd(s, 1041) == 105) && (rd(s, 1042) == 103)) ? 9 :
  99;

// 1=str (name/limit/modifyWebpackConfig), 2=str_or_arr (path),
// 5=arr (ignore), 7=bool (running/gzip/brotli/webpack), 9=str_or_obj (import)
fn val_kind_of(kid:int) -> int =
  ((kid == 0) || (kid == 2) || (kid == 9)) ? 1 :
  (kid == 1) ? 2 :
  (kid == 3) ? 9 :
  (kid == 4) ? 5 :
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

fn finish_entry_key(s:ints) -> ints =
  let kid = key_id_of(s) in
  let mask = rd(s, 2008) in
  (kid == 99) ? set_err(s, 7) :
  (bit_set(mask, kid) == 1) ? set_err(s, 8) :
  wr(wr(wr(wr(s, 2008, mask + key_bit_of(kid)), 2009, val_kind_of(kid)), 2014, kid), 2004, 3);

fn finish_entry_str(s:ints) -> ints =
  let sl = rd(s, 2006) in
  (sl == 0) ? set_err(s, 9) :
  wr(wr(s, 2004, 7), 2005, 0);

// Phase 0: root expects '['
fn step_phase_0(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 91) ? wr(wr(wr(wr(s, 2001, 1), 2004, 1), 2005, 0), 2003, 0) :
  set_err(s, 2);

// Phase 1: inside root array, expect ']' (if not trailing comma) or '{' (starts new entry)
fn step_phase_1(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 93) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 19)) :
  (c == 123) ? push_stack(wr(wr(wr(s, 2004, 21), 2005, 0), 2008, 0), 0) :
  set_err(s, 4);

// Phase 21: inside entry object, expect '}' (if not trailing comma) or '"' (key start)
fn step_phase_21(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 125) ? ((rd(s, 2005) == 1) ? set_err(s, 5) : wr(wr(wr(s, 2003, 0), 2004, 8), 2005, 0)) :
  (c == 34) ? wr(wr(wr(s, 2004, 2), 2006, 0), 2007, 0) :
  set_err(s, 4);

// Phase 2: inside entry key string
fn step_phase_2(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_str_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? finish_entry_key(s) :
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

fn step_phase_4_str_or_obj(s:ints, c:int) -> ints =
  (c == 34) ? wr(wr(wr(wr(s, 2004, 5), 2006, 0), 2007, 0), 2012, 0) :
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
  (vk == 2) ? step_phase_4_str_or_arr(s, c) :
  (vk == 5) ? step_phase_4_gen_arr(s, c) :
  (vk == 7) ? step_phase_4_bool(s, c) :
  step_phase_4_str_or_obj(s, c);

fn step_phase_5(s:ints, c:int) -> ints =
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (rd(s, 2007) == 1) ? ((is_valid_esc(c) == 1) ? wr(store_str_char(s, c), 2007, 0) : set_err(s, 6)) :
  (c == 92) ? wr(s, 2007, 1) :
  (c == 34) ? finish_entry_str(s) :
  store_str_char(s, c);

// Phase 7: after entry field value
fn step_phase_7(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 44) ? wr(wr(s, 2004, 21), 2005, 1) :
  (c == 125) ? wr(wr(wr(s, 2003, 0), 2004, 8), 2005, 0) :
  set_err(s, 13);

// Phase 8: after entry object in root array
fn step_phase_8(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 44) ? wr(wr(s, 2004, 1), 2005, 1) :
  (c == 93) ? wr(wr(wr(s, 2003, 0), 2002, 1), 2004, 19) :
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
  (ph == 8) ? step_phase_8(s, c) :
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
  (ph == 21) ? step_phase_21(s, c) :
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
  wr(wr(wr(s, 2013, 2), 0, 91), 1, 93);

fn load_t02(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 91), 1, 123), 2, 125), 3, 93);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 40), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 34), 10, 100), 11, 105), 12, 115), 13, 116), 14, 47), 15, 97), 16, 112), 17, 112), 18, 46), 19, 106), 20, 115), 21, 34), 22, 44), 23, 34), 24, 108), 25, 105), 26, 109), 27, 105), 28, 116), 29, 34), 30, 58), 31, 34), 32, 49), 33, 48), 34, 32), 35, 107), 36, 66), 37, 34), 38, 125), 39, 93);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 53), 0, 91), 1, 123), 2, 34), 3, 110), 4, 97), 5, 109), 6, 101), 7, 34), 8, 58), 9, 34), 10, 97), 11, 112), 12, 112), 13, 34), 14, 44), 15, 34), 16, 112), 17, 97), 18, 116), 19, 104), 20, 34), 21, 58), 22, 34), 23, 100), 24, 105), 25, 115), 26, 116), 27, 47), 28, 97), 29, 112), 30, 112), 31, 46), 32, 106), 33, 115), 34, 34), 35, 44), 36, 34), 37, 108), 38, 105), 39, 109), 40, 105), 41, 116), 42, 34), 43, 58), 44, 34), 45, 50), 46, 53), 47, 32), 48, 107), 49, 66), 50, 34), 51, 125), 52, 93);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 52), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 91), 10, 34), 11, 100), 12, 105), 13, 115), 14, 116), 15, 47), 16, 97), 17, 46), 18, 106), 19, 115), 20, 34), 21, 44), 22, 34), 23, 100), 24, 105), 25, 115), 26, 116), 27, 47), 28, 98), 29, 46), 30, 106), 31, 115), 32, 34), 33, 93), 34, 44), 35, 34), 36, 108), 37, 105), 38, 109), 39, 105), 40, 116), 41, 34), 42, 58), 43, 34), 44, 53), 45, 48), 46, 32), 47, 107), 48, 66), 49, 34), 50, 125), 51, 93);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 45), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 34), 10, 100), 11, 105), 12, 115), 13, 116), 14, 47), 15, 105), 16, 110), 17, 100), 18, 101), 19, 120), 20, 46), 21, 106), 22, 115), 23, 34), 24, 44), 25, 34), 26, 105), 27, 109), 28, 112), 29, 111), 30, 114), 31, 116), 32, 34), 33, 58), 34, 34), 35, 123), 36, 32), 37, 102), 38, 111), 39, 111), 40, 32), 41, 125), 42, 34), 43, 125), 44, 93);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 61), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 34), 10, 100), 11, 105), 12, 115), 13, 116), 14, 47), 15, 105), 16, 110), 17, 100), 18, 101), 19, 120), 20, 46), 21, 106), 22, 115), 23, 34), 24, 44), 25, 34), 26, 105), 27, 109), 28, 112), 29, 111), 30, 114), 31, 116), 32, 34), 33, 58), 34, 123), 35, 34), 36, 100), 37, 105), 38, 115), 39, 116), 40, 47), 41, 105), 42, 110), 43, 100), 44, 101), 45, 120), 46, 46), 47, 106), 48, 115), 49, 34), 50, 58), 51, 34), 52, 123), 53, 32), 54, 97), 55, 32), 56, 125), 57, 34), 58, 125), 59, 125), 60, 93);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 55), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 34), 10, 100), 11, 105), 12, 115), 13, 116), 14, 47), 15, 97), 16, 112), 17, 112), 18, 46), 19, 106), 20, 115), 21, 34), 22, 44), 23, 34), 24, 105), 25, 103), 26, 110), 27, 111), 28, 114), 29, 101), 30, 34), 31, 58), 32, 91), 33, 34), 34, 114), 35, 101), 36, 97), 37, 99), 38, 116), 39, 34), 40, 44), 41, 34), 42, 114), 43, 101), 44, 97), 45, 99), 46, 116), 47, 45), 48, 100), 49, 111), 50, 109), 51, 34), 52, 93), 53, 125), 54, 93);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 40), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 34), 10, 100), 11, 105), 12, 115), 13, 116), 14, 47), 15, 97), 16, 112), 17, 112), 18, 46), 19, 106), 20, 115), 21, 34), 22, 44), 23, 34), 24, 114), 25, 117), 26, 110), 27, 110), 28, 105), 29, 110), 30, 103), 31, 34), 32, 58), 33, 102), 34, 97), 35, 108), 36, 115), 37, 101), 38, 125), 39, 93);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 36), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 34), 10, 100), 11, 105), 12, 115), 13, 116), 14, 47), 15, 97), 16, 112), 17, 112), 18, 46), 19, 106), 20, 115), 21, 34), 22, 44), 23, 34), 24, 103), 25, 122), 26, 105), 27, 112), 28, 34), 29, 58), 30, 116), 31, 114), 32, 117), 33, 101), 34, 125), 35, 93);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 39), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 34), 10, 100), 11, 105), 12, 115), 13, 116), 14, 47), 15, 97), 16, 112), 17, 112), 18, 46), 19, 106), 20, 115), 21, 34), 22, 44), 23, 34), 24, 98), 25, 114), 26, 111), 27, 116), 28, 108), 29, 105), 30, 34), 31, 58), 32, 102), 33, 97), 34, 108), 35, 115), 36, 101), 37, 125), 38, 93);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 40), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 34), 10, 100), 11, 105), 12, 115), 13, 116), 14, 47), 15, 97), 16, 112), 17, 112), 18, 46), 19, 106), 20, 115), 21, 34), 22, 44), 23, 34), 24, 119), 25, 101), 26, 98), 27, 112), 28, 97), 29, 99), 30, 107), 31, 34), 32, 58), 33, 102), 34, 97), 35, 108), 36, 115), 37, 101), 38, 125), 39, 93);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 56), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 34), 10, 100), 11, 105), 12, 115), 13, 116), 14, 47), 15, 97), 16, 112), 17, 112), 18, 46), 19, 106), 20, 115), 21, 34), 22, 44), 23, 34), 24, 109), 25, 111), 26, 100), 27, 105), 28, 102), 29, 121), 30, 87), 31, 101), 32, 98), 33, 112), 34, 97), 35, 99), 36, 107), 37, 67), 38, 111), 39, 110), 40, 102), 41, 105), 42, 103), 43, 34), 44, 58), 45, 34), 46, 46), 47, 47), 48, 119), 49, 112), 50, 46), 51, 106), 52, 115), 53, 34), 54, 125), 55, 93);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 57), 0, 91), 1, 123), 2, 34), 3, 110), 4, 97), 5, 109), 6, 101), 7, 34), 8, 58), 9, 34), 10, 97), 11, 34), 12, 44), 13, 34), 14, 108), 15, 105), 16, 109), 17, 105), 18, 116), 19, 34), 20, 58), 21, 34), 22, 49), 23, 32), 24, 107), 25, 66), 26, 34), 27, 125), 28, 44), 29, 123), 30, 34), 31, 110), 32, 97), 33, 109), 34, 101), 35, 34), 36, 58), 37, 34), 38, 98), 39, 34), 40, 44), 41, 34), 42, 108), 43, 105), 44, 109), 45, 105), 46, 116), 47, 34), 48, 58), 49, 34), 50, 50), 51, 32), 52, 107), 53, 66), 54, 34), 55, 125), 56, 93);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 60), 0, 91), 1, 123), 2, 34), 3, 103), 4, 122), 5, 105), 6, 112), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 44), 14, 34), 15, 98), 16, 114), 17, 111), 18, 116), 19, 108), 20, 105), 21, 34), 22, 58), 23, 116), 24, 114), 25, 117), 26, 101), 27, 44), 28, 34), 29, 114), 30, 117), 31, 110), 32, 110), 33, 105), 34, 110), 35, 103), 36, 34), 37, 58), 38, 102), 39, 97), 40, 108), 41, 115), 42, 101), 43, 44), 44, 34), 45, 119), 46, 101), 47, 98), 48, 112), 49, 97), 50, 99), 51, 107), 52, 34), 53, 58), 54, 116), 55, 114), 56, 117), 57, 101), 58, 125), 59, 93);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 242), 0, 32), 1, 91), 2, 10), 3, 32), 4, 32), 5, 123), 6, 10), 7, 32), 8, 32), 9, 32), 10, 32), 11, 34), 12, 110), 13, 97), 14, 109), 15, 101), 16, 34), 17, 58), 18, 32), 19, 34), 20, 109), 21, 97), 22, 105), 23, 110), 24, 34), 25, 44), 26, 10), 27, 32), 28, 32), 29, 32), 30, 32), 31, 34), 32, 112), 33, 97), 34, 116), 35, 104), 36, 34), 37, 58), 38, 32), 39, 34), 40, 100), 41, 105), 42, 115), 43, 116), 44, 47), 45, 109), 46, 97), 47, 105), 48, 110), 49, 46), 50, 106), 51, 115), 52, 34), 53, 44), 54, 10), 55, 32), 56, 32), 57, 32), 58, 32), 59, 34), 60, 108), 61, 105), 62, 109), 63, 105), 64, 116), 65, 34), 66, 58), 67, 32), 68, 34), 69, 49), 70, 53), 71, 32), 72, 107), 73, 66), 74, 34), 75, 44), 76, 10), 77, 32), 78, 32), 79, 32), 80, 32), 81, 34), 82, 105), 83, 109), 84, 112), 85, 111), 86, 114), 87, 116), 88, 34), 89, 58), 90, 32), 91, 34), 92, 42), 93, 34), 94, 44), 95, 10), 96, 32), 97, 32), 98, 32), 99, 32), 100, 34), 101, 105), 102, 103), 103, 110), 104, 111), 105, 114), 106, 101), 107, 34), 108, 58), 109, 32), 110, 91), 111, 34), 112, 102), 113, 115), 114, 34), 115, 93), 116, 44), 117, 10), 118, 32), 119, 32), 120, 32), 121, 32), 122, 34), 123, 114), 124, 117), 125, 110), 126, 110), 127, 105), 128, 110), 129, 103), 130, 34), 131, 58), 132, 32), 133, 102), 134, 97), 135, 108), 136, 115), 137, 101), 138, 44), 139, 10), 140, 32), 141, 32), 142, 32), 143, 32), 144, 34), 145, 103), 146, 122), 147, 105), 148, 112), 149, 34), 150, 58), 151, 32), 152, 116), 153, 114), 154, 117), 155, 101), 156, 44), 157, 10), 158, 32), 159, 32), 160, 32), 161, 32), 162, 34), 163, 98), 164, 114), 165, 111), 166, 116), 167, 108), 168, 105), 169, 34), 170, 58), 171, 32), 172, 102), 173, 97), 174, 108), 175, 115), 176, 101), 177, 44), 178, 10), 179, 32), 180, 32), 181, 32), 182, 32), 183, 34), 184, 119), 185, 101), 186, 98), 187, 112), 188, 97), 189, 99), 190, 107), 191, 34), 192, 58), 193, 32), 194, 116), 195, 114), 196, 117), 197, 101), 198, 44), 199, 10), 200, 32), 201, 32), 202, 32), 203, 32), 204, 34), 205, 109), 206, 111), 207, 100), 208, 105), 209, 102), 210, 121), 211, 87), 212, 101), 213, 98), 214, 112), 215, 97), 216, 99), 217, 107), 218, 67), 219, 111), 220, 110), 221, 102), 222, 105), 223, 103), 224, 34), 225, 58), 226, 32), 227, 34), 228, 46), 229, 47), 230, 109), 231, 46), 232, 106), 233, 115), 234, 34), 235, 10), 236, 32), 237, 32), 238, 125), 239, 10), 240, 93), 241, 32);

fn load_t17(s:ints) -> ints =
  wr(s, 2013, 0);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 123), 1, 125);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(s, 2013, 6), 0, 34), 1, 115), 2, 105), 3, 122), 4, 101), 5, 34);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(s, 2013, 2), 0, 49), 1, 48);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 116), 1, 114), 2, 117), 3, 101);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(s, 2013, 3), 0, 91), 1, 93), 2, 120);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 91), 1, 34), 2, 100), 3, 105), 4, 115), 5, 116), 6, 47), 7, 97), 8, 46), 9, 106), 10, 115), 11, 34), 12, 93);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(s, 2013, 5), 0, 91), 1, 49), 2, 50), 3, 51), 4, 93);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(s, 2013, 4), 0, 91), 1, 91), 2, 93), 3, 93);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 91), 1, 123), 2, 34), 3, 117), 4, 110), 5, 107), 6, 110), 7, 111), 8, 119), 9, 110), 10, 34), 11, 58), 12, 116), 13, 114), 14, 117), 15, 101), 16, 125), 17, 93);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 25), 0, 91), 1, 123), 2, 34), 3, 110), 4, 97), 5, 109), 6, 101), 7, 34), 8, 58), 9, 34), 10, 97), 11, 34), 12, 44), 13, 34), 14, 110), 15, 97), 16, 109), 17, 101), 18, 34), 19, 58), 20, 34), 21, 98), 22, 34), 23, 125), 24, 93);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 31), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 34), 10, 97), 11, 46), 12, 106), 13, 115), 14, 34), 15, 44), 16, 34), 17, 112), 18, 97), 19, 116), 20, 104), 21, 34), 22, 58), 23, 34), 24, 98), 25, 46), 26, 106), 27, 115), 28, 34), 29, 125), 30, 93);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 28), 0, 91), 1, 123), 2, 34), 3, 103), 4, 122), 5, 105), 6, 112), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 44), 14, 34), 15, 103), 16, 122), 17, 105), 18, 112), 19, 34), 20, 58), 21, 102), 22, 97), 23, 108), 24, 115), 25, 101), 26, 125), 27, 93);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 91), 1, 123), 2, 34), 3, 110), 4, 97), 5, 109), 6, 101), 7, 34), 8, 58), 9, 49), 10, 50), 11, 51), 12, 125), 13, 93);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 91), 1, 123), 2, 34), 3, 110), 4, 97), 5, 109), 6, 101), 7, 34), 8, 58), 9, 34), 10, 34), 11, 125), 12, 93);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 125), 14, 93);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 13), 0, 91), 1, 123), 2, 34), 3, 112), 4, 97), 5, 116), 6, 104), 7, 34), 8, 58), 9, 123), 10, 125), 11, 125), 12, 93);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 91), 1, 123), 2, 34), 3, 108), 4, 105), 5, 109), 6, 105), 7, 116), 8, 34), 9, 58), 10, 49), 11, 48), 12, 125), 13, 93);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 14), 0, 91), 1, 123), 2, 34), 3, 108), 4, 105), 5, 109), 6, 105), 7, 116), 8, 34), 9, 58), 10, 34), 11, 34), 12, 125), 13, 93);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 15), 0, 91), 1, 123), 2, 34), 3, 105), 4, 109), 5, 112), 6, 111), 7, 114), 8, 116), 9, 34), 10, 58), 11, 91), 12, 93), 13, 125), 14, 93);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 20), 0, 91), 1, 123), 2, 34), 3, 105), 4, 103), 5, 110), 6, 111), 7, 114), 8, 101), 9, 34), 10, 58), 11, 34), 12, 114), 13, 101), 14, 97), 15, 99), 16, 116), 17, 34), 18, 125), 19, 93);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 21), 0, 91), 1, 123), 2, 34), 3, 114), 4, 117), 5, 110), 6, 110), 7, 105), 8, 110), 9, 103), 10, 34), 11, 58), 12, 34), 13, 102), 14, 97), 15, 108), 16, 115), 17, 101), 18, 34), 19, 125), 20, 93);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 12), 0, 91), 1, 123), 2, 34), 3, 103), 4, 122), 5, 105), 6, 112), 7, 34), 8, 58), 9, 49), 10, 125), 11, 93);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 19), 0, 91), 1, 123), 2, 34), 3, 98), 4, 114), 5, 111), 6, 116), 7, 108), 8, 105), 9, 34), 10, 58), 11, 34), 12, 116), 13, 114), 14, 117), 15, 101), 16, 34), 17, 125), 18, 93);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 18), 0, 91), 1, 123), 2, 34), 3, 119), 4, 101), 5, 98), 6, 112), 7, 97), 8, 99), 9, 107), 10, 34), 11, 58), 12, 110), 13, 117), 14, 108), 15, 108), 16, 125), 17, 93);

fn load_t42(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(s, 2013, 5), 0, 91), 1, 123), 2, 125), 3, 44), 4, 93);

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 91), 1, 123), 2, 34), 3, 103), 4, 122), 5, 105), 6, 112), 7, 34), 8, 58), 9, 116), 10, 114), 11, 117), 12, 101), 13, 44), 14, 125), 15, 93);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2013, 16), 0, 91), 1, 123), 2, 34), 3, 110), 4, 97), 5, 109), 6, 101), 7, 34), 8, 58), 9, 34), 10, 97), 11, 1), 12, 98), 13, 34), 14, 125), 15, 93);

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
    4007, 1398426701);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_passes, 44, wr(run_all_tests(s), 4002, 0), 0));
