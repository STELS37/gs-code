// Standalone pure-GS zero-libc TFLint .tflint.hcl HCL2 config validator
// Subsystem: selfhost-pure-gs/integrations/tflint-hcl-cfg-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..1023     input bytes
//   1024..1034  parser state scalars
//   1040..1047  singleton seen flags (8 slots)
//   7936..7943  output header (pass_all, passed, total, 999, 1, 1, 1, 0x54464c54)
//   7944..7987  per-test pass flags (44 tests)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || b == 95) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn match_item(s:ints, ks:int, kl:int) -> int =
  let c0 = rd(s, ks) in
  let c1 = kl > 1 ? rd(s, ks + 1) : 0 in
  let c2 = kl > 2 ? rd(s, ks + 2) : 0 in
  let c3 = kl > 3 ? rd(s, ks + 3) : 0 in
  let c4 = kl > 4 ? rd(s, ks + 4) : 0 in
  let c5 = kl > 5 ? rd(s, ks + 5) : 0 in
  let c6 = kl > 6 ? rd(s, ks + 6) : 0 in
  let c7 = kl > 7 ? rd(s, ks + 7) : 0 in
  let c8 = kl > 8 ? rd(s, ks + 8) : 0 in
  let c9 = kl > 9 ? rd(s, ks + 9) : 0 in
  let c10 = kl > 10 ? rd(s, ks + 10) : 0 in
  let c11 = kl > 11 ? rd(s, ks + 11) : 0 in
  let c12 = kl > 12 ? rd(s, ks + 12) : 0 in
  let c13 = kl > 13 ? rd(s, ks + 13) : 0 in
  let c14 = kl > 14 ? rd(s, ks + 14) : 0 in
  let c15 = kl > 15 ? rd(s, ks + 15) : 0 in
  let c16 = kl > 16 ? rd(s, ks + 16) : 0 in
  let c17 = kl > 17 ? rd(s, ks + 17) : 0 in
  let c18 = kl > 18 ? rd(s, ks + 18) : 0 in
  (kl == 6 && c0 == 99 && c1 == 111 && c2 == 110 && c3 == 102 && c4 == 105 && c5 == 103) ? 0 :
  (kl == 6 && c0 == 112 && c1 == 108 && c2 == 117 && c3 == 103 && c4 == 105 && c5 == 110) ? 1 :
  (kl == 4 && c0 == 114 && c1 == 117 && c2 == 108 && c3 == 101) ? 2 :
  (kl == 6 && c0 == 109 && c1 == 111 && c2 == 100 && c3 == 117 && c4 == 108 && c5 == 101) ? 3 :
  (kl == 7 && c0 == 101 && c1 == 110 && c2 == 97 && c3 == 98 && c4 == 108 && c5 == 101 && c6 == 100) ? 4 :
  (kl == 7 && c0 == 118 && c1 == 101 && c2 == 114 && c3 == 115 && c4 == 105 && c5 == 111 && c6 == 110) ? 5 :
  (kl == 6 && c0 == 115 && c1 == 111 && c2 == 117 && c3 == 114 && c4 == 99 && c5 == 101) ? 6 :
  (kl == 6 && c0 == 102 && c1 == 111 && c2 == 114 && c3 == 109 && c4 == 97 && c5 == 116) ? 7 :
  (kl == 16 && c0 == 99 && c1 == 97 && c2 == 108 && c3 == 108 && c4 == 95 && c5 == 109 && c6 == 111 && c7 == 100 && c8 == 117 && c9 == 108 && c10 == 101 && c11 == 95 && c12 == 116 && c13 == 121 && c14 == 112 && c15 == 101) ? 8 :
  (kl == 5 && c0 == 102 && c1 == 111 && c2 == 114 && c3 == 99 && c4 == 101) ? 9 :
  (kl == 19 && c0 == 100 && c1 == 105 && c2 == 115 && c3 == 97 && c4 == 98 && c5 == 108 && c6 == 101 && c7 == 100 && c8 == 95 && c9 == 98 && c10 == 121 && c11 == 95 && c12 == 100 && c13 == 101 && c14 == 102 && c15 == 97 && c16 == 117 && c17 == 108 && c18 == 116) ? 10 :
  -1;

fn item_kind(iid:int) -> int =
  iid == 0 ? 1 :
  iid == 1 ? 5 :
  iid == 2 ? 5 :
  iid == 3 ? 5 :
  iid == 4 ? 3 :
  iid == 5 ? 3 :
  iid == 6 ? 3 :
  iid == 7 ? 3 :
  iid == 8 ? 3 :
  iid == 9 ? 3 :
  iid == 10 ? 3 :
  0;

fn item_slot(iid:int) -> int =
  iid == 0 ? 0 :
  iid == 1 ? -1 :
  iid == 2 ? -1 :
  iid == 3 ? -1 :
  iid == 4 ? 1 :
  iid == 5 ? 2 :
  iid == 6 ? 3 :
  iid == 7 ? 4 :
  iid == 8 ? 5 :
  iid == 9 ? 6 :
  iid == 10 ? 7 :
  -1;

fn set_err(s:ints, code:int) -> ints = wr(s, 1025, code);

fn start_comment(s:ints, ret:int) -> ints = wr(wr(s, 1034, ret), 1024, 6);
fn start_slash(s:ints, ret:int) -> ints = wr(wr(s, 1034, ret), 1024, 9);
fn start_str(s:ints, ret:int) -> ints = wr(wr(s, 1033, ret), 1024, 7);

fn step_s0(s:ints, b:int, i:int) -> ints =
  (is_ws(b) == 1 || b == 10) ? s :
  b == 35 ? start_comment(s, 0) :
  b == 47 ? start_slash(s, 0) :
  is_id(b) == 1 ? wr(wr(s, 1028, i), 1024, 1) :
  set_err(s, 1);

fn open_block(s:ints) -> ints =
  let d = rd(s, 1026) in
  wr(wr(s, 1026, d + 1), 1024, 5);

fn open_assign(s:ints) -> ints =
  wr(wr(s, 1032, 0), 1024, 3);

fn step_s2(s:ints, b:int) -> ints =
  let k = rd(s, 1030) in
  is_ws(b) == 1 ? s :
  b == 61 ? (k == 3 ? open_assign(s) : set_err(s, 20)) :
  b == 34 ? (k == 5 ? start_str(s, 2) : set_err(s, 23)) :
  b == 123 ? ((k == 1 || k == 5) ? open_block(s) : set_err(s, 21)) :
  set_err(s, 22);

fn step_s1_end(s:ints, b:int, i:int) -> ints =
  let ks = rd(s, 1028) in
  let kl = i - ks in
  let iid = kl <= 0 ? -2 : match_item(s, ks, kl) in
  let kind = iid >= 0 ? item_kind(iid) : 0 in
  let slot = iid >= 0 ? item_slot(iid) : -1 in
  let dup = slot >= 0 ? rd(s, 1040 + slot) : 0 in
  kl <= 0 ? set_err(s, 10) :
  iid < 0 ? set_err(s, 11) :
  dup != 0 ? set_err(s, 12) :
  let s1 = slot >= 0 ? wr(s, 1040 + slot, 1) : s in
  let s2 = wr(s1, 1030, kind) in
  let s3 = wr(s2, 1024, 2) in
  step_s2(s3, b);

fn step_s1(s:ints, b:int, i:int) -> ints =
  is_id(b) == 1 ? s : step_s1_end(s, b, i);

fn step_s3_val(s:ints, b:int) -> ints =
  let s1 = wr(s, 1032, 1) in
  b == 123 ? open_block(s1) :
  b == 34 ? start_str(s1, 4) : wr(s1, 1024, 4);

fn step_s3(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  (b == 10 || b == 35) ? set_err(s, 30) :
  step_s3_val(s, b);

fn step_s4(s:ints, b:int) -> ints =
  b == 10 ? wr(s, 1024, 0) :
  b == 35 ? start_comment(s, 0) :
  b == 47 ? start_slash(s, 0) :
  b == 34 ? start_str(s, 4) : s;

fn close_block_brace(s:ints) -> ints =
  let d = rd(s, 1026) in
  let nd = d - 1 in
  d <= 0 ? set_err(s, 40) :
  wr(wr(s, 1026, nd), 1024, nd == 0 ? 0 : 5);

fn open_inner_brace(s:ints) -> ints =
  let d = rd(s, 1026) in
  wr(s, 1026, d + 1);

fn step_s5(s:ints, b:int) -> ints =
  b == 123 ? open_inner_brace(s) :
  b == 125 ? close_block_brace(s) :
  b == 34 ? start_str(s, 5) :
  b == 35 ? start_comment(s, 5) :
  b == 47 ? start_slash(s, 5) : s;

fn step_s6(s:ints, b:int) -> ints =
  let ret = rd(s, 1034) in
  b == 10 ? wr(s, 1024, ret) : s;

fn step_s7(s:ints, b:int) -> ints =
  let ret = rd(s, 1033) in
  b == 92 ? wr(s, 1024, 8) :
  b == 34 ? wr(s, 1024, ret) : s;

fn step_s8(s:ints, b:int) -> ints = wr(s, 1024, 7);

fn step_s9(s:ints, b:int) -> ints =
  b == 47 ? wr(s, 1024, 6) : set_err(s, 50);

fn step_dispatch(s:ints, b:int, i:int) -> ints =
  let st = rd(s, 1024) in
  st == 0 ? step_s0(s, b, i) :
  st == 1 ? step_s1(s, b, i) :
  st == 2 ? step_s2(s, b) :
  st == 3 ? step_s3(s, b) :
  st == 4 ? step_s4(s, b) :
  st == 5 ? step_s5(s, b) :
  st == 6 ? step_s6(s, b) :
  st == 7 ? step_s7(s, b) :
  st == 8 ? step_s8(s, b) :
  step_s9(s, b);

fn step_cr_check(s:ints, b:int, i:int, pcr:int) -> ints =
  let s1 = wr(s, 1031, b == 13 ? 1 : 0) in
  (pcr == 1 && b != 10) ? set_err(s1, 91) :
  b == 13 ? s1 :
  step_dispatch(s1, b, i);

fn step_byte(s:ints, i:int, ctx:int) -> ints =
  let err = rd(s, 1025) in
  let b = rd(s, i) in
  let pcr = rd(s, 1031) in
  err != 0 ? s :
  is_ctrl(b) == 1 ? set_err(s, 90) :
  step_cr_check(s, b, i, pcr);

fn init_state(s:ints) -> ints =
  let s1 = wr(s, 1024, 0) in
  let s2 = wr(s1, 1025, 0) in
  let s3 = wr(s2, 1026, 0) in
  let s4 = wr(s3, 1028, 0) in
  let s5 = wr(s4, 1029, 0) in
  let s6 = wr(s5, 1030, 0) in
  let s7 = wr(s6, 1031, 0) in
  let s8 = wr(s7, 1032, 0) in
  let s9 = wr(s8, 1033, 0) in
  let s10 = wr(s9, 1034, 0) in
  let z0 = wr(s10, 1040, 0) in
  let z1 = wr(z0, 1041, 0) in
  let z2 = wr(z1, 1042, 0) in
  let z3 = wr(z2, 1043, 0) in
  let z4 = wr(z3, 1044, 0) in
  let z5 = wr(z4, 1045, 0) in
  let z6 = wr(z5, 1046, 0) in
  let z7 = wr(z6, 1047, 0) in
  z7;

fn eof_check(s:ints) -> int =
  let err = rd(s, 1025) in
  let st = rd(s, 1024) in
  let d = rd(s, 1026) in
  let pcr = rd(s, 1031) in
  let ret = rd(s, 1034) in
  err != 0 ? err :
  pcr != 0 ? 92 :
  d != 0 ? 93 :
  (st == 0 || st == 4) ? 0 :
  (st == 6 && ret == 0) ? 0 :
  94;

fn validate_buf(s:ints, n:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(step_byte, n, s0, 0) in
  let ec = eof_check(s1) in
  wr(s1, 1025, ec);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let p = rd(s, 7937) in
  let s1 = wr(s, 7944 + tid, ok) in
  ok == 1 ? wr(s1, 7937, p + 1) : s1;

fn test_0(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 102) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 103) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 123) in
  let w_8 = wr(w_7, 8, 10) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 99) in
  let w_12 = wr(w_11, 12, 97) in
  let w_13 = wr(w_12, 13, 108) in
  let w_14 = wr(w_13, 14, 108) in
  let w_15 = wr(w_14, 15, 95) in
  let w_16 = wr(w_15, 16, 109) in
  let w_17 = wr(w_16, 17, 111) in
  let w_18 = wr(w_17, 18, 100) in
  let w_19 = wr(w_18, 19, 117) in
  let w_20 = wr(w_19, 20, 108) in
  let w_21 = wr(w_20, 21, 101) in
  let w_22 = wr(w_21, 22, 95) in
  let w_23 = wr(w_22, 23, 116) in
  let w_24 = wr(w_23, 24, 121) in
  let w_25 = wr(w_24, 25, 112) in
  let w_26 = wr(w_25, 26, 101) in
  let w_27 = wr(w_26, 27, 32) in
  let w_28 = wr(w_27, 28, 61) in
  let w_29 = wr(w_28, 29, 32) in
  let w_30 = wr(w_29, 30, 34) in
  let w_31 = wr(w_30, 31, 97) in
  let w_32 = wr(w_31, 32, 108) in
  let w_33 = wr(w_32, 33, 108) in
  let w_34 = wr(w_33, 34, 34) in
  let w_35 = wr(w_34, 35, 10) in
  let w_36 = wr(w_35, 36, 125) in
  let w_37 = wr(w_36, 37, 10) in
  let res = validate_buf(w_37, 38) in
  let ec = rd(res, 1025) in
  record_test(res, 0, ec == 0 ? 1 : 0);

fn test_1(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 108) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 103) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 110) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 97) in
  let w_9 = wr(w_8, 9, 119) in
  let w_10 = wr(w_9, 10, 115) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 123) in
  let w_14 = wr(w_13, 14, 10) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 101) in
  let w_18 = wr(w_17, 18, 110) in
  let w_19 = wr(w_18, 19, 97) in
  let w_20 = wr(w_19, 20, 98) in
  let w_21 = wr(w_20, 21, 108) in
  let w_22 = wr(w_21, 22, 101) in
  let w_23 = wr(w_22, 23, 100) in
  let w_24 = wr(w_23, 24, 32) in
  let w_25 = wr(w_24, 25, 61) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 116) in
  let w_28 = wr(w_27, 28, 114) in
  let w_29 = wr(w_28, 29, 117) in
  let w_30 = wr(w_29, 30, 101) in
  let w_31 = wr(w_30, 31, 10) in
  let w_32 = wr(w_31, 32, 125) in
  let w_33 = wr(w_32, 33, 10) in
  let res = validate_buf(w_33, 34) in
  let ec = rd(res, 1025) in
  record_test(res, 1, ec == 0 ? 1 : 0);

fn test_2(s:ints) -> ints =
  let w_0 = wr(s, 0, 114) in
  let w_1 = wr(w_0, 1, 117) in
  let w_2 = wr(w_1, 2, 108) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 34) in
  let w_6 = wr(w_5, 6, 116) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 114) in
  let w_9 = wr(w_8, 9, 114) in
  let w_10 = wr(w_9, 10, 97) in
  let w_11 = wr(w_10, 11, 102) in
  let w_12 = wr(w_11, 12, 111) in
  let w_13 = wr(w_12, 13, 114) in
  let w_14 = wr(w_13, 14, 109) in
  let w_15 = wr(w_14, 15, 95) in
  let w_16 = wr(w_15, 16, 100) in
  let w_17 = wr(w_16, 17, 101) in
  let w_18 = wr(w_17, 18, 112) in
  let w_19 = wr(w_18, 19, 114) in
  let w_20 = wr(w_19, 20, 101) in
  let w_21 = wr(w_20, 21, 99) in
  let w_22 = wr(w_21, 22, 97) in
  let w_23 = wr(w_22, 23, 116) in
  let w_24 = wr(w_23, 24, 101) in
  let w_25 = wr(w_24, 25, 100) in
  let w_26 = wr(w_25, 26, 95) in
  let w_27 = wr(w_26, 27, 105) in
  let w_28 = wr(w_27, 28, 110) in
  let w_29 = wr(w_28, 29, 100) in
  let w_30 = wr(w_29, 30, 101) in
  let w_31 = wr(w_30, 31, 120) in
  let w_32 = wr(w_31, 32, 34) in
  let w_33 = wr(w_32, 33, 32) in
  let w_34 = wr(w_33, 34, 123) in
  let w_35 = wr(w_34, 35, 10) in
  let w_36 = wr(w_35, 36, 32) in
  let w_37 = wr(w_36, 37, 32) in
  let w_38 = wr(w_37, 38, 101) in
  let w_39 = wr(w_38, 39, 110) in
  let w_40 = wr(w_39, 40, 97) in
  let w_41 = wr(w_40, 41, 98) in
  let w_42 = wr(w_41, 42, 108) in
  let w_43 = wr(w_42, 43, 101) in
  let w_44 = wr(w_43, 44, 100) in
  let w_45 = wr(w_44, 45, 32) in
  let w_46 = wr(w_45, 46, 61) in
  let w_47 = wr(w_46, 47, 32) in
  let w_48 = wr(w_47, 48, 116) in
  let w_49 = wr(w_48, 49, 114) in
  let w_50 = wr(w_49, 50, 117) in
  let w_51 = wr(w_50, 51, 101) in
  let w_52 = wr(w_51, 52, 10) in
  let w_53 = wr(w_52, 53, 125) in
  let w_54 = wr(w_53, 54, 10) in
  let res = validate_buf(w_54, 55) in
  let ec = rd(res, 1025) in
  record_test(res, 2, ec == 0 ? 1 : 0);

fn test_3(s:ints) -> ints =
  let w_0 = wr(s, 0, 109) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 100) in
  let w_3 = wr(w_2, 3, 117) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 118) in
  let w_9 = wr(w_8, 9, 112) in
  let w_10 = wr(w_9, 10, 99) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 123) in
  let w_14 = wr(w_13, 14, 10) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 115) in
  let w_18 = wr(w_17, 18, 111) in
  let w_19 = wr(w_18, 19, 117) in
  let w_20 = wr(w_19, 20, 114) in
  let w_21 = wr(w_20, 21, 99) in
  let w_22 = wr(w_21, 22, 101) in
  let w_23 = wr(w_22, 23, 32) in
  let w_24 = wr(w_23, 24, 61) in
  let w_25 = wr(w_24, 25, 32) in
  let w_26 = wr(w_25, 26, 34) in
  let w_27 = wr(w_26, 27, 46) in
  let w_28 = wr(w_27, 28, 47) in
  let w_29 = wr(w_28, 29, 109) in
  let w_30 = wr(w_29, 30, 111) in
  let w_31 = wr(w_30, 31, 100) in
  let w_32 = wr(w_31, 32, 117) in
  let w_33 = wr(w_32, 33, 108) in
  let w_34 = wr(w_33, 34, 101) in
  let w_35 = wr(w_34, 35, 115) in
  let w_36 = wr(w_35, 36, 47) in
  let w_37 = wr(w_36, 37, 118) in
  let w_38 = wr(w_37, 38, 112) in
  let w_39 = wr(w_38, 39, 99) in
  let w_40 = wr(w_39, 40, 34) in
  let w_41 = wr(w_40, 41, 10) in
  let w_42 = wr(w_41, 42, 125) in
  let w_43 = wr(w_42, 43, 10) in
  let res = validate_buf(w_43, 44) in
  let ec = rd(res, 1025) in
  record_test(res, 3, ec == 0 ? 1 : 0);

fn test_4(s:ints) -> ints =
  let w_0 = wr(s, 0, 101) in
  let w_1 = wr(w_0, 1, 110) in
  let w_2 = wr(w_1, 2, 97) in
  let w_3 = wr(w_2, 3, 98) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 100) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 61) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 116) in
  let w_11 = wr(w_10, 11, 114) in
  let w_12 = wr(w_11, 12, 117) in
  let w_13 = wr(w_12, 13, 101) in
  let w_14 = wr(w_13, 14, 10) in
  let res = validate_buf(w_14, 15) in
  let ec = rd(res, 1025) in
  record_test(res, 4, ec == 0 ? 1 : 0);

fn test_5(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 115) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 111) in
  let w_6 = wr(w_5, 6, 110) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 61) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 48) in
  let w_12 = wr(w_11, 12, 46) in
  let w_13 = wr(w_12, 13, 51) in
  let w_14 = wr(w_13, 14, 53) in
  let w_15 = wr(w_14, 15, 46) in
  let w_16 = wr(w_15, 16, 48) in
  let w_17 = wr(w_16, 17, 34) in
  let w_18 = wr(w_17, 18, 10) in
  let res = validate_buf(w_18, 19) in
  let ec = rd(res, 1025) in
  record_test(res, 5, ec == 0 ? 1 : 0);

fn test_6(s:ints) -> ints =
  let w_0 = wr(s, 0, 115) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 114) in
  let w_4 = wr(w_3, 4, 99) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 61) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 103) in
  let w_11 = wr(w_10, 11, 105) in
  let w_12 = wr(w_11, 12, 116) in
  let w_13 = wr(w_12, 13, 104) in
  let w_14 = wr(w_13, 14, 117) in
  let w_15 = wr(w_14, 15, 98) in
  let w_16 = wr(w_15, 16, 46) in
  let w_17 = wr(w_16, 17, 99) in
  let w_18 = wr(w_17, 18, 111) in
  let w_19 = wr(w_18, 19, 109) in
  let w_20 = wr(w_19, 20, 47) in
  let w_21 = wr(w_20, 21, 116) in
  let w_22 = wr(w_21, 22, 101) in
  let w_23 = wr(w_22, 23, 114) in
  let w_24 = wr(w_23, 24, 114) in
  let w_25 = wr(w_24, 25, 97) in
  let w_26 = wr(w_25, 26, 102) in
  let w_27 = wr(w_26, 27, 111) in
  let w_28 = wr(w_27, 28, 114) in
  let w_29 = wr(w_28, 29, 109) in
  let w_30 = wr(w_29, 30, 45) in
  let w_31 = wr(w_30, 31, 108) in
  let w_32 = wr(w_31, 32, 105) in
  let w_33 = wr(w_32, 33, 110) in
  let w_34 = wr(w_33, 34, 116) in
  let w_35 = wr(w_34, 35, 101) in
  let w_36 = wr(w_35, 36, 114) in
  let w_37 = wr(w_36, 37, 115) in
  let w_38 = wr(w_37, 38, 47) in
  let w_39 = wr(w_38, 39, 116) in
  let w_40 = wr(w_39, 40, 102) in
  let w_41 = wr(w_40, 41, 108) in
  let w_42 = wr(w_41, 42, 105) in
  let w_43 = wr(w_42, 43, 110) in
  let w_44 = wr(w_43, 44, 116) in
  let w_45 = wr(w_44, 45, 45) in
  let w_46 = wr(w_45, 46, 114) in
  let w_47 = wr(w_46, 47, 117) in
  let w_48 = wr(w_47, 48, 108) in
  let w_49 = wr(w_48, 49, 101) in
  let w_50 = wr(w_49, 50, 115) in
  let w_51 = wr(w_50, 51, 101) in
  let w_52 = wr(w_51, 52, 116) in
  let w_53 = wr(w_52, 53, 45) in
  let w_54 = wr(w_53, 54, 97) in
  let w_55 = wr(w_54, 55, 119) in
  let w_56 = wr(w_55, 56, 115) in
  let w_57 = wr(w_56, 57, 34) in
  let w_58 = wr(w_57, 58, 10) in
  let res = validate_buf(w_58, 59) in
  let ec = rd(res, 1025) in
  record_test(res, 6, ec == 0 ? 1 : 0);

fn test_7(s:ints) -> ints =
  let w_0 = wr(s, 0, 102) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 109) in
  let w_4 = wr(w_3, 4, 97) in
  let w_5 = wr(w_4, 5, 116) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 61) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 99) in
  let w_11 = wr(w_10, 11, 111) in
  let w_12 = wr(w_11, 12, 109) in
  let w_13 = wr(w_12, 13, 112) in
  let w_14 = wr(w_13, 14, 97) in
  let w_15 = wr(w_14, 15, 99) in
  let w_16 = wr(w_15, 16, 116) in
  let w_17 = wr(w_16, 17, 34) in
  let w_18 = wr(w_17, 18, 10) in
  let res = validate_buf(w_18, 19) in
  let ec = rd(res, 1025) in
  record_test(res, 7, ec == 0 ? 1 : 0);

fn test_8(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 108) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 95) in
  let w_5 = wr(w_4, 5, 109) in
  let w_6 = wr(w_5, 6, 111) in
  let w_7 = wr(w_6, 7, 100) in
  let w_8 = wr(w_7, 8, 117) in
  let w_9 = wr(w_8, 9, 108) in
  let w_10 = wr(w_9, 10, 101) in
  let w_11 = wr(w_10, 11, 95) in
  let w_12 = wr(w_11, 12, 116) in
  let w_13 = wr(w_12, 13, 121) in
  let w_14 = wr(w_13, 14, 112) in
  let w_15 = wr(w_14, 15, 101) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 61) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 34) in
  let w_20 = wr(w_19, 20, 108) in
  let w_21 = wr(w_20, 21, 111) in
  let w_22 = wr(w_21, 22, 99) in
  let w_23 = wr(w_22, 23, 97) in
  let w_24 = wr(w_23, 24, 108) in
  let w_25 = wr(w_24, 25, 34) in
  let w_26 = wr(w_25, 26, 10) in
  let res = validate_buf(w_26, 27) in
  let ec = rd(res, 1025) in
  record_test(res, 8, ec == 0 ? 1 : 0);

fn test_9(s:ints) -> ints =
  let w_0 = wr(s, 0, 102) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 99) in
  let w_4 = wr(w_3, 4, 101) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 61) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 102) in
  let w_9 = wr(w_8, 9, 97) in
  let w_10 = wr(w_9, 10, 108) in
  let w_11 = wr(w_10, 11, 115) in
  let w_12 = wr(w_11, 12, 101) in
  let w_13 = wr(w_12, 13, 10) in
  let res = validate_buf(w_13, 14) in
  let ec = rd(res, 1025) in
  record_test(res, 9, ec == 0 ? 1 : 0);

fn test_10(s:ints) -> ints =
  let w_0 = wr(s, 0, 100) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 115) in
  let w_3 = wr(w_2, 3, 97) in
  let w_4 = wr(w_3, 4, 98) in
  let w_5 = wr(w_4, 5, 108) in
  let w_6 = wr(w_5, 6, 101) in
  let w_7 = wr(w_6, 7, 100) in
  let w_8 = wr(w_7, 8, 95) in
  let w_9 = wr(w_8, 9, 98) in
  let w_10 = wr(w_9, 10, 121) in
  let w_11 = wr(w_10, 11, 95) in
  let w_12 = wr(w_11, 12, 100) in
  let w_13 = wr(w_12, 13, 101) in
  let w_14 = wr(w_13, 14, 102) in
  let w_15 = wr(w_14, 15, 97) in
  let w_16 = wr(w_15, 16, 117) in
  let w_17 = wr(w_16, 17, 108) in
  let w_18 = wr(w_17, 18, 116) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 61) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 116) in
  let w_23 = wr(w_22, 23, 114) in
  let w_24 = wr(w_23, 24, 117) in
  let w_25 = wr(w_24, 25, 101) in
  let w_26 = wr(w_25, 26, 10) in
  let res = validate_buf(w_26, 27) in
  let ec = rd(res, 1025) in
  record_test(res, 10, ec == 0 ? 1 : 0);

fn test_11(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 102) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 103) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 123) in
  let w_8 = wr(w_7, 8, 10) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 102) in
  let w_12 = wr(w_11, 12, 111) in
  let w_13 = wr(w_12, 13, 114) in
  let w_14 = wr(w_13, 14, 109) in
  let w_15 = wr(w_14, 15, 97) in
  let w_16 = wr(w_15, 16, 116) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 61) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 34) in
  let w_21 = wr(w_20, 21, 106) in
  let w_22 = wr(w_21, 22, 115) in
  let w_23 = wr(w_22, 23, 111) in
  let w_24 = wr(w_23, 24, 110) in
  let w_25 = wr(w_24, 25, 34) in
  let w_26 = wr(w_25, 26, 10) in
  let w_27 = wr(w_26, 27, 32) in
  let w_28 = wr(w_27, 28, 32) in
  let w_29 = wr(w_28, 29, 102) in
  let w_30 = wr(w_29, 30, 111) in
  let w_31 = wr(w_30, 31, 114) in
  let w_32 = wr(w_31, 32, 99) in
  let w_33 = wr(w_32, 33, 101) in
  let w_34 = wr(w_33, 34, 32) in
  let w_35 = wr(w_34, 35, 61) in
  let w_36 = wr(w_35, 36, 32) in
  let w_37 = wr(w_36, 37, 116) in
  let w_38 = wr(w_37, 38, 114) in
  let w_39 = wr(w_38, 39, 117) in
  let w_40 = wr(w_39, 40, 101) in
  let w_41 = wr(w_40, 41, 10) in
  let w_42 = wr(w_41, 42, 125) in
  let w_43 = wr(w_42, 43, 10) in
  let w_44 = wr(w_43, 44, 112) in
  let w_45 = wr(w_44, 45, 108) in
  let w_46 = wr(w_45, 46, 117) in
  let w_47 = wr(w_46, 47, 103) in
  let w_48 = wr(w_47, 48, 105) in
  let w_49 = wr(w_48, 49, 110) in
  let w_50 = wr(w_49, 50, 32) in
  let w_51 = wr(w_50, 51, 34) in
  let w_52 = wr(w_51, 52, 97) in
  let w_53 = wr(w_52, 53, 119) in
  let w_54 = wr(w_53, 54, 115) in
  let w_55 = wr(w_54, 55, 34) in
  let w_56 = wr(w_55, 56, 32) in
  let w_57 = wr(w_56, 57, 123) in
  let w_58 = wr(w_57, 58, 10) in
  let w_59 = wr(w_58, 59, 32) in
  let w_60 = wr(w_59, 60, 32) in
  let w_61 = wr(w_60, 61, 101) in
  let w_62 = wr(w_61, 62, 110) in
  let w_63 = wr(w_62, 63, 97) in
  let w_64 = wr(w_63, 64, 98) in
  let w_65 = wr(w_64, 65, 108) in
  let w_66 = wr(w_65, 66, 101) in
  let w_67 = wr(w_66, 67, 100) in
  let w_68 = wr(w_67, 68, 32) in
  let w_69 = wr(w_68, 69, 61) in
  let w_70 = wr(w_69, 70, 32) in
  let w_71 = wr(w_70, 71, 116) in
  let w_72 = wr(w_71, 72, 114) in
  let w_73 = wr(w_72, 73, 117) in
  let w_74 = wr(w_73, 74, 101) in
  let w_75 = wr(w_74, 75, 10) in
  let w_76 = wr(w_75, 76, 125) in
  let w_77 = wr(w_76, 77, 10) in
  let w_78 = wr(w_77, 78, 112) in
  let w_79 = wr(w_78, 79, 108) in
  let w_80 = wr(w_79, 80, 117) in
  let w_81 = wr(w_80, 81, 103) in
  let w_82 = wr(w_81, 82, 105) in
  let w_83 = wr(w_82, 83, 110) in
  let w_84 = wr(w_83, 84, 32) in
  let w_85 = wr(w_84, 85, 34) in
  let w_86 = wr(w_85, 86, 103) in
  let w_87 = wr(w_86, 87, 111) in
  let w_88 = wr(w_87, 88, 111) in
  let w_89 = wr(w_88, 89, 103) in
  let w_90 = wr(w_89, 90, 108) in
  let w_91 = wr(w_90, 91, 101) in
  let w_92 = wr(w_91, 92, 34) in
  let w_93 = wr(w_92, 93, 32) in
  let w_94 = wr(w_93, 94, 123) in
  let w_95 = wr(w_94, 95, 10) in
  let w_96 = wr(w_95, 96, 32) in
  let w_97 = wr(w_96, 97, 32) in
  let w_98 = wr(w_97, 98, 101) in
  let w_99 = wr(w_98, 99, 110) in
  let w_100 = wr(w_99, 100, 97) in
  let w_101 = wr(w_100, 101, 98) in
  let w_102 = wr(w_101, 102, 108) in
  let w_103 = wr(w_102, 103, 101) in
  let w_104 = wr(w_103, 104, 100) in
  let w_105 = wr(w_104, 105, 32) in
  let w_106 = wr(w_105, 106, 61) in
  let w_107 = wr(w_106, 107, 32) in
  let w_108 = wr(w_107, 108, 102) in
  let w_109 = wr(w_108, 109, 97) in
  let w_110 = wr(w_109, 110, 108) in
  let w_111 = wr(w_110, 111, 115) in
  let w_112 = wr(w_111, 112, 101) in
  let w_113 = wr(w_112, 113, 10) in
  let w_114 = wr(w_113, 114, 125) in
  let w_115 = wr(w_114, 115, 10) in
  let w_116 = wr(w_115, 116, 114) in
  let w_117 = wr(w_116, 117, 117) in
  let w_118 = wr(w_117, 118, 108) in
  let w_119 = wr(w_118, 119, 101) in
  let w_120 = wr(w_119, 120, 32) in
  let w_121 = wr(w_120, 121, 34) in
  let w_122 = wr(w_121, 122, 114) in
  let w_123 = wr(w_122, 123, 49) in
  let w_124 = wr(w_123, 124, 34) in
  let w_125 = wr(w_124, 125, 32) in
  let w_126 = wr(w_125, 126, 123) in
  let w_127 = wr(w_126, 127, 125) in
  let w_128 = wr(w_127, 128, 10) in
  let res = validate_buf(w_128, 129) in
  let ec = rd(res, 1025) in
  record_test(res, 11, ec == 0 ? 1 : 0);

fn test_12(s:ints) -> ints =
  let w_0 = wr(s, 0, 114) in
  let w_1 = wr(w_0, 1, 117) in
  let w_2 = wr(w_1, 2, 108) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 34) in
  let w_6 = wr(w_5, 6, 97) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 123) in
  let w_10 = wr(w_9, 10, 125) in
  let w_11 = wr(w_10, 11, 10) in
  let w_12 = wr(w_11, 12, 114) in
  let w_13 = wr(w_12, 13, 117) in
  let w_14 = wr(w_13, 14, 108) in
  let w_15 = wr(w_14, 15, 101) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 34) in
  let w_18 = wr(w_17, 18, 98) in
  let w_19 = wr(w_18, 19, 34) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 123) in
  let w_22 = wr(w_21, 22, 125) in
  let w_23 = wr(w_22, 23, 10) in
  let w_24 = wr(w_23, 24, 114) in
  let w_25 = wr(w_24, 25, 117) in
  let w_26 = wr(w_25, 26, 108) in
  let w_27 = wr(w_26, 27, 101) in
  let w_28 = wr(w_27, 28, 32) in
  let w_29 = wr(w_28, 29, 34) in
  let w_30 = wr(w_29, 30, 99) in
  let w_31 = wr(w_30, 31, 34) in
  let w_32 = wr(w_31, 32, 32) in
  let w_33 = wr(w_32, 33, 123) in
  let w_34 = wr(w_33, 34, 125) in
  let w_35 = wr(w_34, 35, 10) in
  let res = validate_buf(w_35, 36) in
  let ec = rd(res, 1025) in
  record_test(res, 12, ec == 0 ? 1 : 0);

fn test_13(s:ints) -> ints =
  let w_0 = wr(s, 0, 109) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 100) in
  let w_3 = wr(w_2, 3, 117) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 109) in
  let w_9 = wr(w_8, 9, 49) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 123) in
  let w_13 = wr(w_12, 13, 125) in
  let w_14 = wr(w_13, 14, 10) in
  let w_15 = wr(w_14, 15, 109) in
  let w_16 = wr(w_15, 16, 111) in
  let w_17 = wr(w_16, 17, 100) in
  let w_18 = wr(w_17, 18, 117) in
  let w_19 = wr(w_18, 19, 108) in
  let w_20 = wr(w_19, 20, 101) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 34) in
  let w_23 = wr(w_22, 23, 109) in
  let w_24 = wr(w_23, 24, 50) in
  let w_25 = wr(w_24, 25, 34) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 123) in
  let w_28 = wr(w_27, 28, 125) in
  let w_29 = wr(w_28, 29, 10) in
  let res = validate_buf(w_29, 30) in
  let ec = rd(res, 1025) in
  record_test(res, 13, ec == 0 ? 1 : 0);

fn test_14(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 102) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 103) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 123) in
  let w_8 = wr(w_7, 8, 13) in
  let w_9 = wr(w_8, 9, 10) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 102) in
  let w_13 = wr(w_12, 13, 111) in
  let w_14 = wr(w_13, 14, 114) in
  let w_15 = wr(w_14, 15, 99) in
  let w_16 = wr(w_15, 16, 101) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 61) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 102) in
  let w_21 = wr(w_20, 21, 97) in
  let w_22 = wr(w_21, 22, 108) in
  let w_23 = wr(w_22, 23, 115) in
  let w_24 = wr(w_23, 24, 101) in
  let w_25 = wr(w_24, 25, 13) in
  let w_26 = wr(w_25, 26, 10) in
  let w_27 = wr(w_26, 27, 125) in
  let w_28 = wr(w_27, 28, 13) in
  let w_29 = wr(w_28, 29, 10) in
  let res = validate_buf(w_29, 30) in
  let ec = rd(res, 1025) in
  record_test(res, 14, ec == 0 ? 1 : 0);

fn test_15(s:ints) -> ints =
  let w_0 = wr(s, 0, 35) in
  let w_1 = wr(w_0, 1, 32) in
  let w_2 = wr(w_1, 2, 104) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 97) in
  let w_5 = wr(w_4, 5, 100) in
  let w_6 = wr(w_5, 6, 101) in
  let w_7 = wr(w_6, 7, 114) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 99) in
  let w_10 = wr(w_9, 10, 111) in
  let w_11 = wr(w_10, 11, 109) in
  let w_12 = wr(w_11, 12, 109) in
  let w_13 = wr(w_12, 13, 101) in
  let w_14 = wr(w_13, 14, 110) in
  let w_15 = wr(w_14, 15, 116) in
  let w_16 = wr(w_15, 16, 10) in
  let w_17 = wr(w_16, 17, 47) in
  let w_18 = wr(w_17, 18, 47) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 115) in
  let w_21 = wr(w_20, 21, 101) in
  let w_22 = wr(w_21, 22, 99) in
  let w_23 = wr(w_22, 23, 111) in
  let w_24 = wr(w_23, 24, 110) in
  let w_25 = wr(w_24, 25, 100) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 99) in
  let w_28 = wr(w_27, 28, 111) in
  let w_29 = wr(w_28, 29, 109) in
  let w_30 = wr(w_29, 30, 109) in
  let w_31 = wr(w_30, 31, 101) in
  let w_32 = wr(w_31, 32, 110) in
  let w_33 = wr(w_32, 33, 116) in
  let w_34 = wr(w_33, 34, 10) in
  let w_35 = wr(w_34, 35, 99) in
  let w_36 = wr(w_35, 36, 111) in
  let w_37 = wr(w_36, 37, 110) in
  let w_38 = wr(w_37, 38, 102) in
  let w_39 = wr(w_38, 39, 105) in
  let w_40 = wr(w_39, 40, 103) in
  let w_41 = wr(w_40, 41, 32) in
  let w_42 = wr(w_41, 42, 123) in
  let w_43 = wr(w_42, 43, 10) in
  let w_44 = wr(w_43, 44, 32) in
  let w_45 = wr(w_44, 45, 32) in
  let w_46 = wr(w_45, 46, 35) in
  let w_47 = wr(w_46, 47, 32) in
  let w_48 = wr(w_47, 48, 105) in
  let w_49 = wr(w_48, 49, 110) in
  let w_50 = wr(w_49, 50, 110) in
  let w_51 = wr(w_50, 51, 101) in
  let w_52 = wr(w_51, 52, 114) in
  let w_53 = wr(w_52, 53, 10) in
  let w_54 = wr(w_53, 54, 32) in
  let w_55 = wr(w_54, 55, 32) in
  let w_56 = wr(w_55, 56, 120) in
  let w_57 = wr(w_56, 57, 32) in
  let w_58 = wr(w_57, 58, 61) in
  let w_59 = wr(w_58, 59, 32) in
  let w_60 = wr(w_59, 60, 34) in
  let w_61 = wr(w_60, 61, 47) in
  let w_62 = wr(w_61, 62, 47) in
  let w_63 = wr(w_62, 63, 32) in
  let w_64 = wr(w_63, 64, 108) in
  let w_65 = wr(w_64, 65, 105) in
  let w_66 = wr(w_65, 66, 116) in
  let w_67 = wr(w_66, 67, 101) in
  let w_68 = wr(w_67, 68, 114) in
  let w_69 = wr(w_68, 69, 97) in
  let w_70 = wr(w_69, 70, 108) in
  let w_71 = wr(w_70, 71, 34) in
  let w_72 = wr(w_71, 72, 10) in
  let w_73 = wr(w_72, 73, 125) in
  let w_74 = wr(w_73, 74, 10) in
  let res = validate_buf(w_74, 75) in
  let ec = rd(res, 1025) in
  record_test(res, 15, ec == 0 ? 1 : 0);

fn test_16(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 108) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 103) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 110) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 97) in
  let w_9 = wr(w_8, 9, 119) in
  let w_10 = wr(w_9, 10, 115) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 123) in
  let w_14 = wr(w_13, 14, 10) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 109) in
  let w_18 = wr(w_17, 18, 101) in
  let w_19 = wr(w_18, 19, 116) in
  let w_20 = wr(w_19, 20, 97) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 61) in
  let w_23 = wr(w_22, 23, 32) in
  let w_24 = wr(w_23, 24, 123) in
  let w_25 = wr(w_24, 25, 32) in
  let w_26 = wr(w_25, 26, 107) in
  let w_27 = wr(w_26, 27, 32) in
  let w_28 = wr(w_27, 28, 61) in
  let w_29 = wr(w_28, 29, 32) in
  let w_30 = wr(w_29, 30, 34) in
  let w_31 = wr(w_30, 31, 123) in
  let w_32 = wr(w_31, 32, 98) in
  let w_33 = wr(w_32, 33, 114) in
  let w_34 = wr(w_33, 34, 97) in
  let w_35 = wr(w_34, 35, 99) in
  let w_36 = wr(w_35, 36, 101) in
  let w_37 = wr(w_36, 37, 115) in
  let w_38 = wr(w_37, 38, 125) in
  let w_39 = wr(w_38, 39, 34) in
  let w_40 = wr(w_39, 40, 32) in
  let w_41 = wr(w_40, 41, 125) in
  let w_42 = wr(w_41, 42, 10) in
  let w_43 = wr(w_42, 43, 125) in
  let w_44 = wr(w_43, 44, 10) in
  let res = validate_buf(w_44, 45) in
  let ec = rd(res, 1025) in
  record_test(res, 16, ec == 0 ? 1 : 0);

fn test_17(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 115) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 111) in
  let w_6 = wr(w_5, 6, 110) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 61) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 49) in
  let w_12 = wr(w_11, 12, 46) in
  let w_13 = wr(w_12, 13, 48) in
  let w_14 = wr(w_13, 14, 32) in
  let w_15 = wr(w_14, 15, 92) in
  let w_16 = wr(w_15, 16, 34) in
  let w_17 = wr(w_16, 17, 114) in
  let w_18 = wr(w_17, 18, 99) in
  let w_19 = wr(w_18, 19, 92) in
  let w_20 = wr(w_19, 20, 34) in
  let w_21 = wr(w_20, 21, 34) in
  let w_22 = wr(w_21, 22, 10) in
  let res = validate_buf(w_22, 23) in
  let ec = rd(res, 1025) in
  record_test(res, 17, ec == 0 ? 1 : 0);

fn test_18(s:ints) -> ints =
  let res = validate_buf(s, 0) in
  let ec = rd(res, 1025) in
  record_test(res, 18, ec == 0 ? 1 : 0);

fn test_19(s:ints) -> ints =
  let w_0 = wr(s, 0, 35) in
  let w_1 = wr(w_0, 1, 32) in
  let w_2 = wr(w_1, 2, 99) in
  let w_3 = wr(w_2, 3, 111) in
  let w_4 = wr(w_3, 4, 109) in
  let w_5 = wr(w_4, 5, 109) in
  let w_6 = wr(w_5, 6, 101) in
  let w_7 = wr(w_6, 7, 110) in
  let w_8 = wr(w_7, 8, 116) in
  let w_9 = wr(w_8, 9, 115) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 111) in
  let w_12 = wr(w_11, 12, 110) in
  let w_13 = wr(w_12, 13, 108) in
  let w_14 = wr(w_13, 14, 121) in
  let w_15 = wr(w_14, 15, 10) in
  let w_16 = wr(w_15, 16, 47) in
  let w_17 = wr(w_16, 17, 47) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 108) in
  let w_20 = wr(w_19, 20, 105) in
  let w_21 = wr(w_20, 21, 110) in
  let w_22 = wr(w_21, 22, 101) in
  let w_23 = wr(w_22, 23, 32) in
  let w_24 = wr(w_23, 24, 50) in
  let w_25 = wr(w_24, 25, 10) in
  let res = validate_buf(w_25, 26) in
  let ec = rd(res, 1025) in
  record_test(res, 19, ec == 0 ? 1 : 0);

fn test_20(s:ints) -> ints =
  let w_0 = wr(s, 0, 102) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 99) in
  let w_4 = wr(w_3, 4, 101) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 61) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 116) in
  let w_9 = wr(w_8, 9, 114) in
  let w_10 = wr(w_9, 10, 117) in
  let w_11 = wr(w_10, 11, 101) in
  let res = validate_buf(w_11, 12) in
  let ec = rd(res, 1025) in
  record_test(res, 20, ec == 0 ? 1 : 0);

fn test_21(s:ints) -> ints =
  let w_0 = wr(s, 0, 102) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 109) in
  let w_4 = wr(w_3, 4, 97) in
  let w_5 = wr(w_4, 5, 116) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 61) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 34) in
  let w_14 = wr(w_13, 14, 100) in
  let w_15 = wr(w_14, 15, 101) in
  let w_16 = wr(w_15, 16, 102) in
  let w_17 = wr(w_16, 17, 97) in
  let w_18 = wr(w_17, 18, 117) in
  let w_19 = wr(w_18, 19, 108) in
  let w_20 = wr(w_19, 20, 116) in
  let w_21 = wr(w_20, 21, 34) in
  let w_22 = wr(w_21, 22, 10) in
  let res = validate_buf(w_22, 23) in
  let ec = rd(res, 1025) in
  record_test(res, 21, ec == 0 ? 1 : 0);

fn test_22(s:ints) -> ints =
  let w_0 = wr(s, 0, 9) in
  let w_1 = wr(w_0, 1, 99) in
  let w_2 = wr(w_1, 2, 111) in
  let w_3 = wr(w_2, 3, 110) in
  let w_4 = wr(w_3, 4, 102) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 103) in
  let w_7 = wr(w_6, 7, 9) in
  let w_8 = wr(w_7, 8, 123) in
  let w_9 = wr(w_8, 9, 9) in
  let w_10 = wr(w_9, 10, 10) in
  let w_11 = wr(w_10, 11, 9) in
  let w_12 = wr(w_11, 12, 9) in
  let w_13 = wr(w_12, 13, 102) in
  let w_14 = wr(w_13, 14, 111) in
  let w_15 = wr(w_14, 15, 114) in
  let w_16 = wr(w_15, 16, 99) in
  let w_17 = wr(w_16, 17, 101) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 61) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 102) in
  let w_22 = wr(w_21, 22, 97) in
  let w_23 = wr(w_22, 23, 108) in
  let w_24 = wr(w_23, 24, 115) in
  let w_25 = wr(w_24, 25, 101) in
  let w_26 = wr(w_25, 26, 10) in
  let w_27 = wr(w_26, 27, 9) in
  let w_28 = wr(w_27, 28, 125) in
  let w_29 = wr(w_28, 29, 10) in
  let res = validate_buf(w_29, 30) in
  let ec = rd(res, 1025) in
  record_test(res, 22, ec == 0 ? 1 : 0);

fn test_23(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 102) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 103) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 123) in
  let w_8 = wr(w_7, 8, 10) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 112) in
  let w_12 = wr(w_11, 12, 108) in
  let w_13 = wr(w_12, 13, 117) in
  let w_14 = wr(w_13, 14, 103) in
  let w_15 = wr(w_14, 15, 105) in
  let w_16 = wr(w_15, 16, 110) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 34) in
  let w_19 = wr(w_18, 19, 120) in
  let w_20 = wr(w_19, 20, 34) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 123) in
  let w_23 = wr(w_22, 23, 10) in
  let w_24 = wr(w_23, 24, 32) in
  let w_25 = wr(w_24, 25, 32) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 32) in
  let w_28 = wr(w_27, 28, 110) in
  let w_29 = wr(w_28, 29, 101) in
  let w_30 = wr(w_29, 30, 115) in
  let w_31 = wr(w_30, 31, 116) in
  let w_32 = wr(w_31, 32, 101) in
  let w_33 = wr(w_32, 33, 100) in
  let w_34 = wr(w_33, 34, 32) in
  let w_35 = wr(w_34, 35, 61) in
  let w_36 = wr(w_35, 36, 32) in
  let w_37 = wr(w_36, 37, 123) in
  let w_38 = wr(w_37, 38, 32) in
  let w_39 = wr(w_38, 39, 97) in
  let w_40 = wr(w_39, 40, 32) in
  let w_41 = wr(w_40, 41, 61) in
  let w_42 = wr(w_41, 42, 32) in
  let w_43 = wr(w_42, 43, 49) in
  let w_44 = wr(w_43, 44, 32) in
  let w_45 = wr(w_44, 45, 125) in
  let w_46 = wr(w_45, 46, 10) in
  let w_47 = wr(w_46, 47, 32) in
  let w_48 = wr(w_47, 48, 32) in
  let w_49 = wr(w_48, 49, 125) in
  let w_50 = wr(w_49, 50, 10) in
  let w_51 = wr(w_50, 51, 125) in
  let w_52 = wr(w_51, 52, 10) in
  let res = validate_buf(w_52, 53) in
  let ec = rd(res, 1025) in
  record_test(res, 23, ec == 0 ? 1 : 0);

fn test_24(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 102) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 103) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 123) in
  let w_8 = wr(w_7, 8, 125) in
  let w_9 = wr(w_8, 9, 10) in
  let w_10 = wr(w_9, 10, 99) in
  let w_11 = wr(w_10, 11, 111) in
  let w_12 = wr(w_11, 12, 110) in
  let w_13 = wr(w_12, 13, 102) in
  let w_14 = wr(w_13, 14, 105) in
  let w_15 = wr(w_14, 15, 103) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 123) in
  let w_18 = wr(w_17, 18, 125) in
  let w_19 = wr(w_18, 19, 10) in
  let res = validate_buf(w_19, 20) in
  let ec = rd(res, 1025) in
  record_test(res, 24, ec != 0 ? 1 : 0);

fn test_25(s:ints) -> ints =
  let w_0 = wr(s, 0, 101) in
  let w_1 = wr(w_0, 1, 110) in
  let w_2 = wr(w_1, 2, 97) in
  let w_3 = wr(w_2, 3, 98) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 100) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 61) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 116) in
  let w_11 = wr(w_10, 11, 114) in
  let w_12 = wr(w_11, 12, 117) in
  let w_13 = wr(w_12, 13, 101) in
  let w_14 = wr(w_13, 14, 10) in
  let w_15 = wr(w_14, 15, 101) in
  let w_16 = wr(w_15, 16, 110) in
  let w_17 = wr(w_16, 17, 97) in
  let w_18 = wr(w_17, 18, 98) in
  let w_19 = wr(w_18, 19, 108) in
  let w_20 = wr(w_19, 20, 101) in
  let w_21 = wr(w_20, 21, 100) in
  let w_22 = wr(w_21, 22, 32) in
  let w_23 = wr(w_22, 23, 61) in
  let w_24 = wr(w_23, 24, 32) in
  let w_25 = wr(w_24, 25, 102) in
  let w_26 = wr(w_25, 26, 97) in
  let w_27 = wr(w_26, 27, 108) in
  let w_28 = wr(w_27, 28, 115) in
  let w_29 = wr(w_28, 29, 101) in
  let w_30 = wr(w_29, 30, 10) in
  let res = validate_buf(w_30, 31) in
  let ec = rd(res, 1025) in
  record_test(res, 25, ec != 0 ? 1 : 0);

fn test_26(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 115) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 111) in
  let w_6 = wr(w_5, 6, 110) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 61) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 49) in
  let w_12 = wr(w_11, 12, 34) in
  let w_13 = wr(w_12, 13, 10) in
  let w_14 = wr(w_13, 14, 118) in
  let w_15 = wr(w_14, 15, 101) in
  let w_16 = wr(w_15, 16, 114) in
  let w_17 = wr(w_16, 17, 115) in
  let w_18 = wr(w_17, 18, 105) in
  let w_19 = wr(w_18, 19, 111) in
  let w_20 = wr(w_19, 20, 110) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 61) in
  let w_23 = wr(w_22, 23, 32) in
  let w_24 = wr(w_23, 24, 34) in
  let w_25 = wr(w_24, 25, 50) in
  let w_26 = wr(w_25, 26, 34) in
  let w_27 = wr(w_26, 27, 10) in
  let res = validate_buf(w_27, 28) in
  let ec = rd(res, 1025) in
  record_test(res, 26, ec != 0 ? 1 : 0);

fn test_27(s:ints) -> ints =
  let w_0 = wr(s, 0, 115) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 114) in
  let w_4 = wr(w_3, 4, 99) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 61) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 97) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 10) in
  let w_13 = wr(w_12, 13, 115) in
  let w_14 = wr(w_13, 14, 111) in
  let w_15 = wr(w_14, 15, 117) in
  let w_16 = wr(w_15, 16, 114) in
  let w_17 = wr(w_16, 17, 99) in
  let w_18 = wr(w_17, 18, 101) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 61) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 34) in
  let w_23 = wr(w_22, 23, 98) in
  let w_24 = wr(w_23, 24, 34) in
  let w_25 = wr(w_24, 25, 10) in
  let res = validate_buf(w_25, 26) in
  let ec = rd(res, 1025) in
  record_test(res, 27, ec != 0 ? 1 : 0);

fn test_28(s:ints) -> ints =
  let w_0 = wr(s, 0, 102) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 109) in
  let w_4 = wr(w_3, 4, 97) in
  let w_5 = wr(w_4, 5, 116) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 61) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 106) in
  let w_11 = wr(w_10, 11, 115) in
  let w_12 = wr(w_11, 12, 111) in
  let w_13 = wr(w_12, 13, 110) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 10) in
  let w_16 = wr(w_15, 16, 102) in
  let w_17 = wr(w_16, 17, 111) in
  let w_18 = wr(w_17, 18, 114) in
  let w_19 = wr(w_18, 19, 109) in
  let w_20 = wr(w_19, 20, 97) in
  let w_21 = wr(w_20, 21, 116) in
  let w_22 = wr(w_21, 22, 32) in
  let w_23 = wr(w_22, 23, 61) in
  let w_24 = wr(w_23, 24, 32) in
  let w_25 = wr(w_24, 25, 34) in
  let w_26 = wr(w_25, 26, 99) in
  let w_27 = wr(w_26, 27, 111) in
  let w_28 = wr(w_27, 28, 109) in
  let w_29 = wr(w_28, 29, 112) in
  let w_30 = wr(w_29, 30, 97) in
  let w_31 = wr(w_30, 31, 99) in
  let w_32 = wr(w_31, 32, 116) in
  let w_33 = wr(w_32, 33, 34) in
  let w_34 = wr(w_33, 34, 10) in
  let res = validate_buf(w_34, 35) in
  let ec = rd(res, 1025) in
  record_test(res, 28, ec != 0 ? 1 : 0);

fn test_29(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 108) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 95) in
  let w_5 = wr(w_4, 5, 109) in
  let w_6 = wr(w_5, 6, 111) in
  let w_7 = wr(w_6, 7, 100) in
  let w_8 = wr(w_7, 8, 117) in
  let w_9 = wr(w_8, 9, 108) in
  let w_10 = wr(w_9, 10, 101) in
  let w_11 = wr(w_10, 11, 95) in
  let w_12 = wr(w_11, 12, 116) in
  let w_13 = wr(w_12, 13, 121) in
  let w_14 = wr(w_13, 14, 112) in
  let w_15 = wr(w_14, 15, 101) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 61) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 34) in
  let w_20 = wr(w_19, 20, 97) in
  let w_21 = wr(w_20, 21, 108) in
  let w_22 = wr(w_21, 22, 108) in
  let w_23 = wr(w_22, 23, 34) in
  let w_24 = wr(w_23, 24, 10) in
  let w_25 = wr(w_24, 25, 99) in
  let w_26 = wr(w_25, 26, 97) in
  let w_27 = wr(w_26, 27, 108) in
  let w_28 = wr(w_27, 28, 108) in
  let w_29 = wr(w_28, 29, 95) in
  let w_30 = wr(w_29, 30, 109) in
  let w_31 = wr(w_30, 31, 111) in
  let w_32 = wr(w_31, 32, 100) in
  let w_33 = wr(w_32, 33, 117) in
  let w_34 = wr(w_33, 34, 108) in
  let w_35 = wr(w_34, 35, 101) in
  let w_36 = wr(w_35, 36, 95) in
  let w_37 = wr(w_36, 37, 116) in
  let w_38 = wr(w_37, 38, 121) in
  let w_39 = wr(w_38, 39, 112) in
  let w_40 = wr(w_39, 40, 101) in
  let w_41 = wr(w_40, 41, 32) in
  let w_42 = wr(w_41, 42, 61) in
  let w_43 = wr(w_42, 43, 32) in
  let w_44 = wr(w_43, 44, 34) in
  let w_45 = wr(w_44, 45, 110) in
  let w_46 = wr(w_45, 46, 111) in
  let w_47 = wr(w_46, 47, 110) in
  let w_48 = wr(w_47, 48, 101) in
  let w_49 = wr(w_48, 49, 34) in
  let w_50 = wr(w_49, 50, 10) in
  let res = validate_buf(w_50, 51) in
  let ec = rd(res, 1025) in
  record_test(res, 29, ec != 0 ? 1 : 0);

fn test_30(s:ints) -> ints =
  let w_0 = wr(s, 0, 102) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 99) in
  let w_4 = wr(w_3, 4, 101) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 61) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 116) in
  let w_9 = wr(w_8, 9, 114) in
  let w_10 = wr(w_9, 10, 117) in
  let w_11 = wr(w_10, 11, 101) in
  let w_12 = wr(w_11, 12, 10) in
  let w_13 = wr(w_12, 13, 102) in
  let w_14 = wr(w_13, 14, 111) in
  let w_15 = wr(w_14, 15, 114) in
  let w_16 = wr(w_15, 16, 99) in
  let w_17 = wr(w_16, 17, 101) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 61) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 102) in
  let w_22 = wr(w_21, 22, 97) in
  let w_23 = wr(w_22, 23, 108) in
  let w_24 = wr(w_23, 24, 115) in
  let w_25 = wr(w_24, 25, 101) in
  let w_26 = wr(w_25, 26, 10) in
  let res = validate_buf(w_26, 27) in
  let ec = rd(res, 1025) in
  record_test(res, 30, ec != 0 ? 1 : 0);

fn test_31(s:ints) -> ints =
  let w_0 = wr(s, 0, 100) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 115) in
  let w_3 = wr(w_2, 3, 97) in
  let w_4 = wr(w_3, 4, 98) in
  let w_5 = wr(w_4, 5, 108) in
  let w_6 = wr(w_5, 6, 101) in
  let w_7 = wr(w_6, 7, 100) in
  let w_8 = wr(w_7, 8, 95) in
  let w_9 = wr(w_8, 9, 98) in
  let w_10 = wr(w_9, 10, 121) in
  let w_11 = wr(w_10, 11, 95) in
  let w_12 = wr(w_11, 12, 100) in
  let w_13 = wr(w_12, 13, 101) in
  let w_14 = wr(w_13, 14, 102) in
  let w_15 = wr(w_14, 15, 97) in
  let w_16 = wr(w_15, 16, 117) in
  let w_17 = wr(w_16, 17, 108) in
  let w_18 = wr(w_17, 18, 116) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 61) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 116) in
  let w_23 = wr(w_22, 23, 114) in
  let w_24 = wr(w_23, 24, 117) in
  let w_25 = wr(w_24, 25, 101) in
  let w_26 = wr(w_25, 26, 10) in
  let w_27 = wr(w_26, 27, 100) in
  let w_28 = wr(w_27, 28, 105) in
  let w_29 = wr(w_28, 29, 115) in
  let w_30 = wr(w_29, 30, 97) in
  let w_31 = wr(w_30, 31, 98) in
  let w_32 = wr(w_31, 32, 108) in
  let w_33 = wr(w_32, 33, 101) in
  let w_34 = wr(w_33, 34, 100) in
  let w_35 = wr(w_34, 35, 95) in
  let w_36 = wr(w_35, 36, 98) in
  let w_37 = wr(w_36, 37, 121) in
  let w_38 = wr(w_37, 38, 95) in
  let w_39 = wr(w_38, 39, 100) in
  let w_40 = wr(w_39, 40, 101) in
  let w_41 = wr(w_40, 41, 102) in
  let w_42 = wr(w_41, 42, 97) in
  let w_43 = wr(w_42, 43, 117) in
  let w_44 = wr(w_43, 44, 108) in
  let w_45 = wr(w_44, 45, 116) in
  let w_46 = wr(w_45, 46, 32) in
  let w_47 = wr(w_46, 47, 61) in
  let w_48 = wr(w_47, 48, 32) in
  let w_49 = wr(w_48, 49, 102) in
  let w_50 = wr(w_49, 50, 97) in
  let w_51 = wr(w_50, 51, 108) in
  let w_52 = wr(w_51, 52, 115) in
  let w_53 = wr(w_52, 53, 101) in
  let w_54 = wr(w_53, 54, 10) in
  let res = validate_buf(w_54, 55) in
  let ec = rd(res, 1025) in
  record_test(res, 31, ec != 0 ? 1 : 0);

fn test_32(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 102) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 103) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 108) in
  let w_9 = wr(w_8, 9, 98) in
  let w_10 = wr(w_9, 10, 108) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 123) in
  let w_14 = wr(w_13, 14, 125) in
  let w_15 = wr(w_14, 15, 10) in
  let res = validate_buf(w_15, 16) in
  let ec = rd(res, 1025) in
  record_test(res, 32, ec != 0 ? 1 : 0);

fn test_33(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 102) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 103) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 61) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 49) in
  let w_10 = wr(w_9, 10, 10) in
  let res = validate_buf(w_10, 11) in
  let ec = rd(res, 1025) in
  record_test(res, 33, ec != 0 ? 1 : 0);

fn test_34(s:ints) -> ints =
  let w_0 = wr(s, 0, 101) in
  let w_1 = wr(w_0, 1, 110) in
  let w_2 = wr(w_1, 2, 97) in
  let w_3 = wr(w_2, 3, 98) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 100) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 123) in
  let w_9 = wr(w_8, 9, 125) in
  let w_10 = wr(w_9, 10, 10) in
  let res = validate_buf(w_10, 11) in
  let ec = rd(res, 1025) in
  record_test(res, 34, ec != 0 ? 1 : 0);

fn test_35(s:ints) -> ints =
  let w_0 = wr(s, 0, 117) in
  let w_1 = wr(w_0, 1, 110) in
  let w_2 = wr(w_1, 2, 107) in
  let w_3 = wr(w_2, 3, 110) in
  let w_4 = wr(w_3, 4, 111) in
  let w_5 = wr(w_4, 5, 119) in
  let w_6 = wr(w_5, 6, 110) in
  let w_7 = wr(w_6, 7, 95) in
  let w_8 = wr(w_7, 8, 98) in
  let w_9 = wr(w_8, 9, 108) in
  let w_10 = wr(w_9, 10, 111) in
  let w_11 = wr(w_10, 11, 99) in
  let w_12 = wr(w_11, 12, 107) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 123) in
  let w_15 = wr(w_14, 15, 125) in
  let w_16 = wr(w_15, 16, 10) in
  let res = validate_buf(w_16, 17) in
  let ec = rd(res, 1025) in
  record_test(res, 35, ec != 0 ? 1 : 0);

fn test_36(s:ints) -> ints =
  let w_0 = wr(s, 0, 117) in
  let w_1 = wr(w_0, 1, 110) in
  let w_2 = wr(w_1, 2, 107) in
  let w_3 = wr(w_2, 3, 110) in
  let w_4 = wr(w_3, 4, 111) in
  let w_5 = wr(w_4, 5, 119) in
  let w_6 = wr(w_5, 6, 110) in
  let w_7 = wr(w_6, 7, 95) in
  let w_8 = wr(w_7, 8, 107) in
  let w_9 = wr(w_8, 9, 101) in
  let w_10 = wr(w_9, 10, 121) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 61) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 49) in
  let w_15 = wr(w_14, 15, 10) in
  let res = validate_buf(w_15, 16) in
  let ec = rd(res, 1025) in
  record_test(res, 36, ec != 0 ? 1 : 0);

fn test_37(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 102) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 103) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 123) in
  let w_8 = wr(w_7, 8, 10) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 102) in
  let w_12 = wr(w_11, 12, 111) in
  let w_13 = wr(w_12, 13, 114) in
  let w_14 = wr(w_13, 14, 99) in
  let w_15 = wr(w_14, 15, 101) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 61) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 116) in
  let w_20 = wr(w_19, 20, 114) in
  let w_21 = wr(w_20, 21, 117) in
  let w_22 = wr(w_21, 22, 101) in
  let w_23 = wr(w_22, 23, 10) in
  let res = validate_buf(w_23, 24) in
  let ec = rd(res, 1025) in
  record_test(res, 37, ec != 0 ? 1 : 0);

fn test_38(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 108) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 103) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 110) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 97) in
  let w_9 = wr(w_8, 9, 119) in
  let w_10 = wr(w_9, 10, 115) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 123) in
  let w_14 = wr(w_13, 14, 10) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 120) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 61) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 34) in
  let w_22 = wr(w_21, 22, 117) in
  let w_23 = wr(w_22, 23, 110) in
  let w_24 = wr(w_23, 24, 99) in
  let w_25 = wr(w_24, 25, 108) in
  let w_26 = wr(w_25, 26, 111) in
  let w_27 = wr(w_26, 27, 115) in
  let w_28 = wr(w_27, 28, 101) in
  let w_29 = wr(w_28, 29, 100) in
  let w_30 = wr(w_29, 30, 10) in
  let w_31 = wr(w_30, 31, 125) in
  let w_32 = wr(w_31, 32, 10) in
  let res = validate_buf(w_32, 33) in
  let ec = rd(res, 1025) in
  record_test(res, 38, ec != 0 ? 1 : 0);

fn test_39(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 102) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 103) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 123) in
  let w_8 = wr(w_7, 8, 10) in
  let w_9 = wr(w_8, 9, 125) in
  let w_10 = wr(w_9, 10, 10) in
  let w_11 = wr(w_10, 11, 125) in
  let w_12 = wr(w_11, 12, 10) in
  let res = validate_buf(w_12, 13) in
  let ec = rd(res, 1025) in
  record_test(res, 39, ec != 0 ? 1 : 0);

fn test_40(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 111) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 102) in
  let w_4 = wr(w_3, 4, 105) in
  let w_5 = wr(w_4, 5, 103) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 123) in
  let w_8 = wr(w_7, 8, 13) in
  let w_9 = wr(w_8, 9, 125) in
  let w_10 = wr(w_9, 10, 10) in
  let res = validate_buf(w_10, 11) in
  let ec = rd(res, 1025) in
  record_test(res, 40, ec != 0 ? 1 : 0);

fn test_41(s:ints) -> ints =
  let w_0 = wr(s, 0, 101) in
  let w_1 = wr(w_0, 1, 110) in
  let w_2 = wr(w_1, 2, 97) in
  let w_3 = wr(w_2, 3, 98) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 100) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 61) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 0) in
  let w_11 = wr(w_10, 11, 116) in
  let w_12 = wr(w_11, 12, 114) in
  let w_13 = wr(w_12, 13, 117) in
  let w_14 = wr(w_13, 14, 101) in
  let w_15 = wr(w_14, 15, 10) in
  let res = validate_buf(w_15, 16) in
  let ec = rd(res, 1025) in
  record_test(res, 41, ec != 0 ? 1 : 0);

fn test_42(s:ints) -> ints =
  let w_0 = wr(s, 0, 101) in
  let w_1 = wr(w_0, 1, 110) in
  let w_2 = wr(w_1, 2, 97) in
  let w_3 = wr(w_2, 3, 98) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 100) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 61) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 127) in
  let w_11 = wr(w_10, 11, 116) in
  let w_12 = wr(w_11, 12, 114) in
  let w_13 = wr(w_12, 13, 117) in
  let w_14 = wr(w_13, 14, 101) in
  let w_15 = wr(w_14, 15, 10) in
  let res = validate_buf(w_15, 16) in
  let ec = rd(res, 1025) in
  record_test(res, 42, ec != 0 ? 1 : 0);

fn test_43(s:ints) -> ints =
  let w_0 = wr(s, 0, 47) in
  let w_1 = wr(w_0, 1, 32) in
  let w_2 = wr(w_1, 2, 98) in
  let w_3 = wr(w_2, 3, 97) in
  let w_4 = wr(w_3, 4, 100) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 99) in
  let w_7 = wr(w_6, 7, 111) in
  let w_8 = wr(w_7, 8, 109) in
  let w_9 = wr(w_8, 9, 109) in
  let w_10 = wr(w_9, 10, 101) in
  let w_11 = wr(w_10, 11, 110) in
  let w_12 = wr(w_11, 12, 116) in
  let w_13 = wr(w_12, 13, 10) in
  let res = validate_buf(w_13, 14) in
  let ec = rd(res, 1025) in
  record_test(res, 43, ec != 0 ? 1 : 0);

fn run_batch_0(s:ints) -> ints =
  let t0 = test_0(s) in
  let t1 = test_1(t0) in
  let t2 = test_2(t1) in
  let t3 = test_3(t2) in
  let t4 = test_4(t3) in
  let t5 = test_5(t4) in
  let t6 = test_6(t5) in
  let t7 = test_7(t6) in
  let t8 = test_8(t7) in
  let t9 = test_9(t8) in
  test_10(t9);

fn run_batch_1(s:ints) -> ints =
  let t11 = test_11(s) in
  let t12 = test_12(t11) in
  let t13 = test_13(t12) in
  let t14 = test_14(t13) in
  let t15 = test_15(t14) in
  let t16 = test_16(t15) in
  let t17 = test_17(t16) in
  let t18 = test_18(t17) in
  let t19 = test_19(t18) in
  let t20 = test_20(t19) in
  test_21(t20);

fn run_batch_2(s:ints) -> ints =
  let t22 = test_22(s) in
  let t23 = test_23(t22) in
  let t24 = test_24(t23) in
  let t25 = test_25(t24) in
  let t26 = test_26(t25) in
  let t27 = test_27(t26) in
  let t28 = test_28(t27) in
  let t29 = test_29(t28) in
  let t30 = test_30(t29) in
  let t31 = test_31(t30) in
  test_32(t31);

fn run_batch_3(s:ints) -> ints =
  let t33 = test_33(s) in
  let t34 = test_34(t33) in
  let t35 = test_35(t34) in
  let t36 = test_36(t35) in
  let t37 = test_37(t36) in
  let t38 = test_38(t37) in
  let t39 = test_39(t38) in
  let t40 = test_40(t39) in
  let t41 = test_41(t40) in
  let t42 = test_42(t41) in
  test_43(t42);

fn main(s:ints) -> ints =
  let h0 = wr(s, 7936, 0) in
  let h1 = wr(h0, 7937, 0) in
  let h2 = wr(h1, 7938, 44) in
  let h3 = wr(h2, 7939, 999) in
  let h4 = wr(h3, 7940, 1) in
  let h5 = wr(h4, 7941, 1) in
  let h6 = wr(h5, 7942, 1) in
  let h7 = wr(h6, 7943, 1413893204) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  wr(r3, 7936, passed == 44 ? 1 : 0);
