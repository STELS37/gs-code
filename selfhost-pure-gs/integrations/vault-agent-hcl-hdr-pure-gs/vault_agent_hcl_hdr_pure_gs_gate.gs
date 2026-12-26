// Standalone pure-GS zero-libc HashiCorp Vault Agent HCL2 config validator
// Subsystem: selfhost-pure-gs/integrations/vault-agent-hcl-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..1023     input bytes
//   1024..1034  parser state scalars
//   1040..1045  singleton seen flags (6 slots)
//   7936..7943  output header (pass_all, passed, total, 999, 1, 1, 1, 0x56414754)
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
  (kl == 9 && c0 == 97 && c1 == 117 && c2 == 116 && c3 == 111 && c4 == 95 && c5 == 97 && c6 == 117 && c7 == 116 && c8 == 104) ? 0 :
  (kl == 5 && c0 == 99 && c1 == 97 && c2 == 99 && c3 == 104 && c4 == 101) ? 1 :
  (kl == 5 && c0 == 118 && c1 == 97 && c2 == 117 && c3 == 108 && c4 == 116) ? 2 :
  (kl == 9 && c0 == 116 && c1 == 101 && c2 == 108 && c3 == 101 && c4 == 109 && c5 == 101 && c6 == 116 && c7 == 114 && c8 == 121) ? 3 :
  (kl == 6 && c0 == 109 && c1 == 101 && c2 == 116 && c3 == 104 && c4 == 111 && c5 == 100) ? 4 :
  (kl == 4 && c0 == 115 && c1 == 105 && c2 == 110 && c3 == 107) ? 5 :
  (kl == 8 && c0 == 108 && c1 == 105 && c2 == 115 && c3 == 116 && c4 == 101 && c5 == 110 && c6 == 101 && c7 == 114) ? 6 :
  (kl == 8 && c0 == 116 && c1 == 101 && c2 == 109 && c3 == 112 && c4 == 108 && c5 == 97 && c6 == 116 && c7 == 101) ? 7 :
  (kl == 8 && c0 == 112 && c1 == 105 && c2 == 100 && c3 == 95 && c4 == 102 && c5 == 105 && c6 == 108 && c7 == 101) ? 8 :
  (kl == 15 && c0 == 101 && c1 == 120 && c2 == 105 && c3 == 116 && c4 == 95 && c5 == 97 && c6 == 102 && c7 == 116 && c8 == 101 && c9 == 114 && c10 == 95 && c11 == 97 && c12 == 117 && c13 == 116 && c14 == 104) ? 9 :
  -1;

fn item_kind(iid:int) -> int =
  iid == 0 ? 1 :
  iid == 1 ? 1 :
  iid == 2 ? 1 :
  iid == 3 ? 1 :
  iid == 4 ? 5 :
  iid == 5 ? 5 :
  iid == 6 ? 5 :
  iid == 7 ? 5 :
  iid == 8 ? 3 :
  iid == 9 ? 3 :
  0;

fn item_slot(iid:int) -> int =
  iid == 0 ? 0 :
  iid == 1 ? 1 :
  iid == 2 ? 2 :
  iid == 3 ? 3 :
  iid == 4 ? -1 :
  iid == 5 ? -1 :
  iid == 6 ? -1 :
  iid == 7 ? -1 :
  iid == 8 ? 4 :
  iid == 9 ? 5 :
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
  z5;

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
  let w_0 = wr(s, 0, 97) in
  let w_1 = wr(w_0, 1, 117) in
  let w_2 = wr(w_1, 2, 116) in
  let w_3 = wr(w_2, 3, 111) in
  let w_4 = wr(w_3, 4, 95) in
  let w_5 = wr(w_4, 5, 97) in
  let w_6 = wr(w_5, 6, 117) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 104) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 123) in
  let w_11 = wr(w_10, 11, 10) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 109) in
  let w_15 = wr(w_14, 15, 101) in
  let w_16 = wr(w_15, 16, 116) in
  let w_17 = wr(w_16, 17, 104) in
  let w_18 = wr(w_17, 18, 111) in
  let w_19 = wr(w_18, 19, 100) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 34) in
  let w_22 = wr(w_21, 22, 97) in
  let w_23 = wr(w_22, 23, 112) in
  let w_24 = wr(w_23, 24, 112) in
  let w_25 = wr(w_24, 25, 114) in
  let w_26 = wr(w_25, 26, 111) in
  let w_27 = wr(w_26, 27, 108) in
  let w_28 = wr(w_27, 28, 101) in
  let w_29 = wr(w_28, 29, 34) in
  let w_30 = wr(w_29, 30, 32) in
  let w_31 = wr(w_30, 31, 123) in
  let w_32 = wr(w_31, 32, 125) in
  let w_33 = wr(w_32, 33, 10) in
  let w_34 = wr(w_33, 34, 125) in
  let w_35 = wr(w_34, 35, 10) in
  let res = validate_buf(w_35, 36) in
  let ec = rd(res, 1025) in
  record_test(res, 0, ec == 0 ? 1 : 0);

fn test_1(s:ints) -> ints =
  let w_0 = wr(s, 0, 109) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 116) in
  let w_3 = wr(w_2, 3, 104) in
  let w_4 = wr(w_3, 4, 111) in
  let w_5 = wr(w_4, 5, 100) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 97) in
  let w_9 = wr(w_8, 9, 112) in
  let w_10 = wr(w_9, 10, 112) in
  let w_11 = wr(w_10, 11, 114) in
  let w_12 = wr(w_11, 12, 111) in
  let w_13 = wr(w_12, 13, 108) in
  let w_14 = wr(w_13, 14, 101) in
  let w_15 = wr(w_14, 15, 34) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 123) in
  let w_18 = wr(w_17, 18, 10) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 109) in
  let w_22 = wr(w_21, 22, 111) in
  let w_23 = wr(w_22, 23, 117) in
  let w_24 = wr(w_23, 24, 110) in
  let w_25 = wr(w_24, 25, 116) in
  let w_26 = wr(w_25, 26, 95) in
  let w_27 = wr(w_26, 27, 112) in
  let w_28 = wr(w_27, 28, 97) in
  let w_29 = wr(w_28, 29, 116) in
  let w_30 = wr(w_29, 30, 104) in
  let w_31 = wr(w_30, 31, 32) in
  let w_32 = wr(w_31, 32, 61) in
  let w_33 = wr(w_32, 33, 32) in
  let w_34 = wr(w_33, 34, 34) in
  let w_35 = wr(w_34, 35, 97) in
  let w_36 = wr(w_35, 36, 117) in
  let w_37 = wr(w_36, 37, 116) in
  let w_38 = wr(w_37, 38, 104) in
  let w_39 = wr(w_38, 39, 47) in
  let w_40 = wr(w_39, 40, 97) in
  let w_41 = wr(w_40, 41, 112) in
  let w_42 = wr(w_41, 42, 112) in
  let w_43 = wr(w_42, 43, 114) in
  let w_44 = wr(w_43, 44, 111) in
  let w_45 = wr(w_44, 45, 108) in
  let w_46 = wr(w_45, 46, 101) in
  let w_47 = wr(w_46, 47, 34) in
  let w_48 = wr(w_47, 48, 10) in
  let w_49 = wr(w_48, 49, 125) in
  let w_50 = wr(w_49, 50, 10) in
  let res = validate_buf(w_50, 51) in
  let ec = rd(res, 1025) in
  record_test(res, 1, ec == 0 ? 1 : 0);

fn test_2(s:ints) -> ints =
  let w_0 = wr(s, 0, 115) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 107) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 34) in
  let w_6 = wr(w_5, 6, 102) in
  let w_7 = wr(w_6, 7, 105) in
  let w_8 = wr(w_7, 8, 108) in
  let w_9 = wr(w_8, 9, 101) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 123) in
  let w_13 = wr(w_12, 13, 10) in
  let w_14 = wr(w_13, 14, 32) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 99) in
  let w_17 = wr(w_16, 17, 111) in
  let w_18 = wr(w_17, 18, 110) in
  let w_19 = wr(w_18, 19, 102) in
  let w_20 = wr(w_19, 20, 105) in
  let w_21 = wr(w_20, 21, 103) in
  let w_22 = wr(w_21, 22, 32) in
  let w_23 = wr(w_22, 23, 61) in
  let w_24 = wr(w_23, 24, 32) in
  let w_25 = wr(w_24, 25, 123) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 112) in
  let w_28 = wr(w_27, 28, 97) in
  let w_29 = wr(w_28, 29, 116) in
  let w_30 = wr(w_29, 30, 104) in
  let w_31 = wr(w_30, 31, 32) in
  let w_32 = wr(w_31, 32, 61) in
  let w_33 = wr(w_32, 33, 32) in
  let w_34 = wr(w_33, 34, 34) in
  let w_35 = wr(w_34, 35, 47) in
  let w_36 = wr(w_35, 36, 116) in
  let w_37 = wr(w_36, 37, 109) in
  let w_38 = wr(w_37, 38, 112) in
  let w_39 = wr(w_38, 39, 47) in
  let w_40 = wr(w_39, 40, 116) in
  let w_41 = wr(w_40, 41, 111) in
  let w_42 = wr(w_41, 42, 107) in
  let w_43 = wr(w_42, 43, 34) in
  let w_44 = wr(w_43, 44, 32) in
  let w_45 = wr(w_44, 45, 125) in
  let w_46 = wr(w_45, 46, 10) in
  let w_47 = wr(w_46, 47, 125) in
  let w_48 = wr(w_47, 48, 10) in
  let res = validate_buf(w_48, 49) in
  let ec = rd(res, 1025) in
  record_test(res, 2, ec == 0 ? 1 : 0);

fn test_3(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 99) in
  let w_3 = wr(w_2, 3, 104) in
  let w_4 = wr(w_3, 4, 101) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 123) in
  let w_7 = wr(w_6, 7, 10) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 117) in
  let w_11 = wr(w_10, 11, 115) in
  let w_12 = wr(w_11, 12, 101) in
  let w_13 = wr(w_12, 13, 95) in
  let w_14 = wr(w_13, 14, 97) in
  let w_15 = wr(w_14, 15, 117) in
  let w_16 = wr(w_15, 16, 116) in
  let w_17 = wr(w_16, 17, 111) in
  let w_18 = wr(w_17, 18, 95) in
  let w_19 = wr(w_18, 19, 97) in
  let w_20 = wr(w_19, 20, 117) in
  let w_21 = wr(w_20, 21, 116) in
  let w_22 = wr(w_21, 22, 104) in
  let w_23 = wr(w_22, 23, 95) in
  let w_24 = wr(w_23, 24, 116) in
  let w_25 = wr(w_24, 25, 111) in
  let w_26 = wr(w_25, 26, 107) in
  let w_27 = wr(w_26, 27, 101) in
  let w_28 = wr(w_27, 28, 110) in
  let w_29 = wr(w_28, 29, 32) in
  let w_30 = wr(w_29, 30, 61) in
  let w_31 = wr(w_30, 31, 32) in
  let w_32 = wr(w_31, 32, 116) in
  let w_33 = wr(w_32, 33, 114) in
  let w_34 = wr(w_33, 34, 117) in
  let w_35 = wr(w_34, 35, 101) in
  let w_36 = wr(w_35, 36, 10) in
  let w_37 = wr(w_36, 37, 125) in
  let w_38 = wr(w_37, 38, 10) in
  let res = validate_buf(w_38, 39) in
  let ec = rd(res, 1025) in
  record_test(res, 3, ec == 0 ? 1 : 0);

fn test_4(s:ints) -> ints =
  let w_0 = wr(s, 0, 108) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 115) in
  let w_3 = wr(w_2, 3, 116) in
  let w_4 = wr(w_3, 4, 101) in
  let w_5 = wr(w_4, 5, 110) in
  let w_6 = wr(w_5, 6, 101) in
  let w_7 = wr(w_6, 7, 114) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 116) in
  let w_11 = wr(w_10, 11, 99) in
  let w_12 = wr(w_11, 12, 112) in
  let w_13 = wr(w_12, 13, 34) in
  let w_14 = wr(w_13, 14, 32) in
  let w_15 = wr(w_14, 15, 123) in
  let w_16 = wr(w_15, 16, 10) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 97) in
  let w_20 = wr(w_19, 20, 100) in
  let w_21 = wr(w_20, 21, 100) in
  let w_22 = wr(w_21, 22, 114) in
  let w_23 = wr(w_22, 23, 101) in
  let w_24 = wr(w_23, 24, 115) in
  let w_25 = wr(w_24, 25, 115) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 61) in
  let w_28 = wr(w_27, 28, 32) in
  let w_29 = wr(w_28, 29, 34) in
  let w_30 = wr(w_29, 30, 49) in
  let w_31 = wr(w_30, 31, 50) in
  let w_32 = wr(w_31, 32, 55) in
  let w_33 = wr(w_32, 33, 46) in
  let w_34 = wr(w_33, 34, 48) in
  let w_35 = wr(w_34, 35, 46) in
  let w_36 = wr(w_35, 36, 48) in
  let w_37 = wr(w_36, 37, 46) in
  let w_38 = wr(w_37, 38, 49) in
  let w_39 = wr(w_38, 39, 58) in
  let w_40 = wr(w_39, 40, 56) in
  let w_41 = wr(w_40, 41, 49) in
  let w_42 = wr(w_41, 42, 48) in
  let w_43 = wr(w_42, 43, 48) in
  let w_44 = wr(w_43, 44, 34) in
  let w_45 = wr(w_44, 45, 10) in
  let w_46 = wr(w_45, 46, 125) in
  let w_47 = wr(w_46, 47, 10) in
  let res = validate_buf(w_47, 48) in
  let ec = rd(res, 1025) in
  record_test(res, 4, ec == 0 ? 1 : 0);

fn test_5(s:ints) -> ints =
  let w_0 = wr(s, 0, 116) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 109) in
  let w_3 = wr(w_2, 3, 112) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 97) in
  let w_6 = wr(w_5, 6, 116) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 123) in
  let w_10 = wr(w_9, 10, 10) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 32) in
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
  let w_23 = wr(w_22, 23, 105) in
  let w_24 = wr(w_23, 24, 110) in
  let w_25 = wr(w_24, 25, 46) in
  let w_26 = wr(w_25, 26, 99) in
  let w_27 = wr(w_26, 27, 116) in
  let w_28 = wr(w_27, 28, 109) in
  let w_29 = wr(w_28, 29, 112) in
  let w_30 = wr(w_29, 30, 108) in
  let w_31 = wr(w_30, 31, 34) in
  let w_32 = wr(w_31, 32, 10) in
  let w_33 = wr(w_32, 33, 125) in
  let w_34 = wr(w_33, 34, 10) in
  let res = validate_buf(w_34, 35) in
  let ec = rd(res, 1025) in
  record_test(res, 5, ec == 0 ? 1 : 0);

fn test_6(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 116) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 123) in
  let w_7 = wr(w_6, 7, 10) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 97) in
  let w_11 = wr(w_10, 11, 100) in
  let w_12 = wr(w_11, 12, 100) in
  let w_13 = wr(w_12, 13, 114) in
  let w_14 = wr(w_13, 14, 101) in
  let w_15 = wr(w_14, 15, 115) in
  let w_16 = wr(w_15, 16, 115) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 61) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 34) in
  let w_21 = wr(w_20, 21, 104) in
  let w_22 = wr(w_21, 22, 116) in
  let w_23 = wr(w_22, 23, 116) in
  let w_24 = wr(w_23, 24, 112) in
  let w_25 = wr(w_24, 25, 115) in
  let w_26 = wr(w_25, 26, 58) in
  let w_27 = wr(w_26, 27, 47) in
  let w_28 = wr(w_27, 28, 47) in
  let w_29 = wr(w_28, 29, 118) in
  let w_30 = wr(w_29, 30, 97) in
  let w_31 = wr(w_30, 31, 117) in
  let w_32 = wr(w_31, 32, 108) in
  let w_33 = wr(w_32, 33, 116) in
  let w_34 = wr(w_33, 34, 46) in
  let w_35 = wr(w_34, 35, 108) in
  let w_36 = wr(w_35, 36, 111) in
  let w_37 = wr(w_36, 37, 99) in
  let w_38 = wr(w_37, 38, 97) in
  let w_39 = wr(w_38, 39, 108) in
  let w_40 = wr(w_39, 40, 58) in
  let w_41 = wr(w_40, 41, 56) in
  let w_42 = wr(w_41, 42, 50) in
  let w_43 = wr(w_42, 43, 48) in
  let w_44 = wr(w_43, 44, 48) in
  let w_45 = wr(w_44, 45, 34) in
  let w_46 = wr(w_45, 46, 10) in
  let w_47 = wr(w_46, 47, 125) in
  let w_48 = wr(w_47, 48, 10) in
  let res = validate_buf(w_48, 49) in
  let ec = rd(res, 1025) in
  record_test(res, 6, ec == 0 ? 1 : 0);

fn test_7(s:ints) -> ints =
  let w_0 = wr(s, 0, 116) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 108) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 109) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 116) in
  let w_7 = wr(w_6, 7, 114) in
  let w_8 = wr(w_7, 8, 121) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 123) in
  let w_11 = wr(w_10, 11, 10) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 112) in
  let w_15 = wr(w_14, 15, 114) in
  let w_16 = wr(w_15, 16, 111) in
  let w_17 = wr(w_16, 17, 109) in
  let w_18 = wr(w_17, 18, 101) in
  let w_19 = wr(w_18, 19, 116) in
  let w_20 = wr(w_19, 20, 104) in
  let w_21 = wr(w_20, 21, 101) in
  let w_22 = wr(w_21, 22, 117) in
  let w_23 = wr(w_22, 23, 115) in
  let w_24 = wr(w_23, 24, 95) in
  let w_25 = wr(w_24, 25, 114) in
  let w_26 = wr(w_25, 26, 101) in
  let w_27 = wr(w_26, 27, 116) in
  let w_28 = wr(w_27, 28, 101) in
  let w_29 = wr(w_28, 29, 110) in
  let w_30 = wr(w_29, 30, 116) in
  let w_31 = wr(w_30, 31, 105) in
  let w_32 = wr(w_31, 32, 111) in
  let w_33 = wr(w_32, 33, 110) in
  let w_34 = wr(w_33, 34, 95) in
  let w_35 = wr(w_34, 35, 116) in
  let w_36 = wr(w_35, 36, 105) in
  let w_37 = wr(w_36, 37, 109) in
  let w_38 = wr(w_37, 38, 101) in
  let w_39 = wr(w_38, 39, 32) in
  let w_40 = wr(w_39, 40, 61) in
  let w_41 = wr(w_40, 41, 32) in
  let w_42 = wr(w_41, 42, 34) in
  let w_43 = wr(w_42, 43, 51) in
  let w_44 = wr(w_43, 44, 48) in
  let w_45 = wr(w_44, 45, 115) in
  let w_46 = wr(w_45, 46, 34) in
  let w_47 = wr(w_46, 47, 10) in
  let w_48 = wr(w_47, 48, 125) in
  let w_49 = wr(w_48, 49, 10) in
  let res = validate_buf(w_49, 50) in
  let ec = rd(res, 1025) in
  record_test(res, 7, ec == 0 ? 1 : 0);

fn test_8(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 100) in
  let w_3 = wr(w_2, 3, 95) in
  let w_4 = wr(w_3, 4, 102) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 61) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 47) in
  let w_13 = wr(w_12, 13, 118) in
  let w_14 = wr(w_13, 14, 97) in
  let w_15 = wr(w_14, 15, 114) in
  let w_16 = wr(w_15, 16, 47) in
  let w_17 = wr(w_16, 17, 114) in
  let w_18 = wr(w_17, 18, 117) in
  let w_19 = wr(w_18, 19, 110) in
  let w_20 = wr(w_19, 20, 47) in
  let w_21 = wr(w_20, 21, 118) in
  let w_22 = wr(w_21, 22, 97) in
  let w_23 = wr(w_22, 23, 117) in
  let w_24 = wr(w_23, 24, 108) in
  let w_25 = wr(w_24, 25, 116) in
  let w_26 = wr(w_25, 26, 45) in
  let w_27 = wr(w_26, 27, 97) in
  let w_28 = wr(w_27, 28, 103) in
  let w_29 = wr(w_28, 29, 101) in
  let w_30 = wr(w_29, 30, 110) in
  let w_31 = wr(w_30, 31, 116) in
  let w_32 = wr(w_31, 32, 46) in
  let w_33 = wr(w_32, 33, 112) in
  let w_34 = wr(w_33, 34, 105) in
  let w_35 = wr(w_34, 35, 100) in
  let w_36 = wr(w_35, 36, 34) in
  let w_37 = wr(w_36, 37, 10) in
  let res = validate_buf(w_37, 38) in
  let ec = rd(res, 1025) in
  record_test(res, 8, ec == 0 ? 1 : 0);

fn test_9(s:ints) -> ints =
  let w_0 = wr(s, 0, 101) in
  let w_1 = wr(w_0, 1, 120) in
  let w_2 = wr(w_1, 2, 105) in
  let w_3 = wr(w_2, 3, 116) in
  let w_4 = wr(w_3, 4, 95) in
  let w_5 = wr(w_4, 5, 97) in
  let w_6 = wr(w_5, 6, 102) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 101) in
  let w_9 = wr(w_8, 9, 114) in
  let w_10 = wr(w_9, 10, 95) in
  let w_11 = wr(w_10, 11, 97) in
  let w_12 = wr(w_11, 12, 117) in
  let w_13 = wr(w_12, 13, 116) in
  let w_14 = wr(w_13, 14, 104) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 61) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 102) in
  let w_19 = wr(w_18, 19, 97) in
  let w_20 = wr(w_19, 20, 108) in
  let w_21 = wr(w_20, 21, 115) in
  let w_22 = wr(w_21, 22, 101) in
  let w_23 = wr(w_22, 23, 10) in
  let res = validate_buf(w_23, 24) in
  let ec = rd(res, 1025) in
  record_test(res, 9, ec == 0 ? 1 : 0);

fn test_10(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 100) in
  let w_3 = wr(w_2, 3, 95) in
  let w_4 = wr(w_3, 4, 102) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 61) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 46) in
  let w_13 = wr(w_12, 13, 47) in
  let w_14 = wr(w_13, 14, 112) in
  let w_15 = wr(w_14, 15, 105) in
  let w_16 = wr(w_15, 16, 100) in
  let w_17 = wr(w_16, 17, 34) in
  let w_18 = wr(w_17, 18, 10) in
  let w_19 = wr(w_18, 19, 101) in
  let w_20 = wr(w_19, 20, 120) in
  let w_21 = wr(w_20, 21, 105) in
  let w_22 = wr(w_21, 22, 116) in
  let w_23 = wr(w_22, 23, 95) in
  let w_24 = wr(w_23, 24, 97) in
  let w_25 = wr(w_24, 25, 102) in
  let w_26 = wr(w_25, 26, 116) in
  let w_27 = wr(w_26, 27, 101) in
  let w_28 = wr(w_27, 28, 114) in
  let w_29 = wr(w_28, 29, 95) in
  let w_30 = wr(w_29, 30, 97) in
  let w_31 = wr(w_30, 31, 117) in
  let w_32 = wr(w_31, 32, 116) in
  let w_33 = wr(w_32, 33, 104) in
  let w_34 = wr(w_33, 34, 32) in
  let w_35 = wr(w_34, 35, 61) in
  let w_36 = wr(w_35, 36, 32) in
  let w_37 = wr(w_36, 37, 116) in
  let w_38 = wr(w_37, 38, 114) in
  let w_39 = wr(w_38, 39, 117) in
  let w_40 = wr(w_39, 40, 101) in
  let w_41 = wr(w_40, 41, 10) in
  let w_42 = wr(w_41, 42, 118) in
  let w_43 = wr(w_42, 43, 97) in
  let w_44 = wr(w_43, 44, 117) in
  let w_45 = wr(w_44, 45, 108) in
  let w_46 = wr(w_45, 46, 116) in
  let w_47 = wr(w_46, 47, 32) in
  let w_48 = wr(w_47, 48, 123) in
  let w_49 = wr(w_48, 49, 125) in
  let w_50 = wr(w_49, 50, 10) in
  let w_51 = wr(w_50, 51, 97) in
  let w_52 = wr(w_51, 52, 117) in
  let w_53 = wr(w_52, 53, 116) in
  let w_54 = wr(w_53, 54, 111) in
  let w_55 = wr(w_54, 55, 95) in
  let w_56 = wr(w_55, 56, 97) in
  let w_57 = wr(w_56, 57, 117) in
  let w_58 = wr(w_57, 58, 116) in
  let w_59 = wr(w_58, 59, 104) in
  let w_60 = wr(w_59, 60, 32) in
  let w_61 = wr(w_60, 61, 123) in
  let w_62 = wr(w_61, 62, 10) in
  let w_63 = wr(w_62, 63, 32) in
  let w_64 = wr(w_63, 64, 32) in
  let w_65 = wr(w_64, 65, 115) in
  let w_66 = wr(w_65, 66, 105) in
  let w_67 = wr(w_66, 67, 110) in
  let w_68 = wr(w_67, 68, 107) in
  let w_69 = wr(w_68, 69, 32) in
  let w_70 = wr(w_69, 70, 34) in
  let w_71 = wr(w_70, 71, 102) in
  let w_72 = wr(w_71, 72, 105) in
  let w_73 = wr(w_72, 73, 108) in
  let w_74 = wr(w_73, 74, 101) in
  let w_75 = wr(w_74, 75, 34) in
  let w_76 = wr(w_75, 76, 32) in
  let w_77 = wr(w_76, 77, 123) in
  let w_78 = wr(w_77, 78, 125) in
  let w_79 = wr(w_78, 79, 10) in
  let w_80 = wr(w_79, 80, 125) in
  let w_81 = wr(w_80, 81, 10) in
  let res = validate_buf(w_81, 82) in
  let ec = rd(res, 1025) in
  record_test(res, 10, ec == 0 ? 1 : 0);

fn test_11(s:ints) -> ints =
  let w_0 = wr(s, 0, 108) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 115) in
  let w_3 = wr(w_2, 3, 116) in
  let w_4 = wr(w_3, 4, 101) in
  let w_5 = wr(w_4, 5, 110) in
  let w_6 = wr(w_5, 6, 101) in
  let w_7 = wr(w_6, 7, 114) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 116) in
  let w_11 = wr(w_10, 11, 99) in
  let w_12 = wr(w_11, 12, 112) in
  let w_13 = wr(w_12, 13, 34) in
  let w_14 = wr(w_13, 14, 32) in
  let w_15 = wr(w_14, 15, 123) in
  let w_16 = wr(w_15, 16, 125) in
  let w_17 = wr(w_16, 17, 10) in
  let w_18 = wr(w_17, 18, 108) in
  let w_19 = wr(w_18, 19, 105) in
  let w_20 = wr(w_19, 20, 115) in
  let w_21 = wr(w_20, 21, 116) in
  let w_22 = wr(w_21, 22, 101) in
  let w_23 = wr(w_22, 23, 110) in
  let w_24 = wr(w_23, 24, 101) in
  let w_25 = wr(w_24, 25, 114) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 34) in
  let w_28 = wr(w_27, 28, 117) in
  let w_29 = wr(w_28, 29, 110) in
  let w_30 = wr(w_29, 30, 105) in
  let w_31 = wr(w_30, 31, 120) in
  let w_32 = wr(w_31, 32, 34) in
  let w_33 = wr(w_32, 33, 32) in
  let w_34 = wr(w_33, 34, 123) in
  let w_35 = wr(w_34, 35, 125) in
  let w_36 = wr(w_35, 36, 10) in
  let res = validate_buf(w_36, 37) in
  let ec = rd(res, 1025) in
  record_test(res, 11, ec == 0 ? 1 : 0);

fn test_12(s:ints) -> ints =
  let w_0 = wr(s, 0, 116) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 109) in
  let w_3 = wr(w_2, 3, 112) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 97) in
  let w_6 = wr(w_5, 6, 116) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 123) in
  let w_10 = wr(w_9, 10, 125) in
  let w_11 = wr(w_10, 11, 10) in
  let w_12 = wr(w_11, 12, 116) in
  let w_13 = wr(w_12, 13, 101) in
  let w_14 = wr(w_13, 14, 109) in
  let w_15 = wr(w_14, 15, 112) in
  let w_16 = wr(w_15, 16, 108) in
  let w_17 = wr(w_16, 17, 97) in
  let w_18 = wr(w_17, 18, 116) in
  let w_19 = wr(w_18, 19, 101) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 123) in
  let w_22 = wr(w_21, 22, 125) in
  let w_23 = wr(w_22, 23, 10) in
  let res = validate_buf(w_23, 24) in
  let ec = rd(res, 1025) in
  record_test(res, 12, ec == 0 ? 1 : 0);

fn test_13(s:ints) -> ints =
  let w_0 = wr(s, 0, 109) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 116) in
  let w_3 = wr(w_2, 3, 104) in
  let w_4 = wr(w_3, 4, 111) in
  let w_5 = wr(w_4, 5, 100) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 97) in
  let w_9 = wr(w_8, 9, 112) in
  let w_10 = wr(w_9, 10, 112) in
  let w_11 = wr(w_10, 11, 114) in
  let w_12 = wr(w_11, 12, 111) in
  let w_13 = wr(w_12, 13, 108) in
  let w_14 = wr(w_13, 14, 101) in
  let w_15 = wr(w_14, 15, 34) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 123) in
  let w_18 = wr(w_17, 18, 125) in
  let w_19 = wr(w_18, 19, 10) in
  let w_20 = wr(w_19, 20, 109) in
  let w_21 = wr(w_20, 21, 101) in
  let w_22 = wr(w_21, 22, 116) in
  let w_23 = wr(w_22, 23, 104) in
  let w_24 = wr(w_23, 24, 111) in
  let w_25 = wr(w_24, 25, 100) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 34) in
  let w_28 = wr(w_27, 28, 106) in
  let w_29 = wr(w_28, 29, 119) in
  let w_30 = wr(w_29, 30, 116) in
  let w_31 = wr(w_30, 31, 34) in
  let w_32 = wr(w_31, 32, 32) in
  let w_33 = wr(w_32, 33, 123) in
  let w_34 = wr(w_33, 34, 125) in
  let w_35 = wr(w_34, 35, 10) in
  let res = validate_buf(w_35, 36) in
  let ec = rd(res, 1025) in
  record_test(res, 13, ec == 0 ? 1 : 0);

fn test_14(s:ints) -> ints =
  let w_0 = wr(s, 0, 115) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 110) in
  let w_3 = wr(w_2, 3, 107) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 34) in
  let w_6 = wr(w_5, 6, 102) in
  let w_7 = wr(w_6, 7, 105) in
  let w_8 = wr(w_7, 8, 108) in
  let w_9 = wr(w_8, 9, 101) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 123) in
  let w_13 = wr(w_12, 13, 125) in
  let w_14 = wr(w_13, 14, 10) in
  let w_15 = wr(w_14, 15, 115) in
  let w_16 = wr(w_15, 16, 105) in
  let w_17 = wr(w_16, 17, 110) in
  let w_18 = wr(w_17, 18, 107) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 34) in
  let w_21 = wr(w_20, 21, 102) in
  let w_22 = wr(w_21, 22, 105) in
  let w_23 = wr(w_22, 23, 108) in
  let w_24 = wr(w_23, 24, 101) in
  let w_25 = wr(w_24, 25, 34) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 123) in
  let w_28 = wr(w_27, 28, 125) in
  let w_29 = wr(w_28, 29, 10) in
  let res = validate_buf(w_29, 30) in
  let ec = rd(res, 1025) in
  record_test(res, 14, ec == 0 ? 1 : 0);

fn test_15(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 116) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 123) in
  let w_7 = wr(w_6, 7, 13) in
  let w_8 = wr(w_7, 8, 10) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 114) in
  let w_12 = wr(w_11, 12, 101) in
  let w_13 = wr(w_12, 13, 116) in
  let w_14 = wr(w_13, 14, 114) in
  let w_15 = wr(w_14, 15, 121) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 61) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 123) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 110) in
  let w_22 = wr(w_21, 22, 117) in
  let w_23 = wr(w_22, 23, 109) in
  let w_24 = wr(w_23, 24, 95) in
  let w_25 = wr(w_24, 25, 114) in
  let w_26 = wr(w_25, 26, 101) in
  let w_27 = wr(w_26, 27, 116) in
  let w_28 = wr(w_27, 28, 114) in
  let w_29 = wr(w_28, 29, 105) in
  let w_30 = wr(w_29, 30, 101) in
  let w_31 = wr(w_30, 31, 115) in
  let w_32 = wr(w_31, 32, 32) in
  let w_33 = wr(w_32, 33, 61) in
  let w_34 = wr(w_33, 34, 32) in
  let w_35 = wr(w_34, 35, 51) in
  let w_36 = wr(w_35, 36, 32) in
  let w_37 = wr(w_36, 37, 125) in
  let w_38 = wr(w_37, 38, 13) in
  let w_39 = wr(w_38, 39, 10) in
  let w_40 = wr(w_39, 40, 125) in
  let w_41 = wr(w_40, 41, 13) in
  let w_42 = wr(w_41, 42, 10) in
  let res = validate_buf(w_42, 43) in
  let ec = rd(res, 1025) in
  record_test(res, 15, ec == 0 ? 1 : 0);

fn test_16(s:ints) -> ints =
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
  let w_36 = wr(w_35, 36, 97) in
  let w_37 = wr(w_36, 37, 99) in
  let w_38 = wr(w_37, 38, 104) in
  let w_39 = wr(w_38, 39, 101) in
  let w_40 = wr(w_39, 40, 32) in
  let w_41 = wr(w_40, 41, 123) in
  let w_42 = wr(w_41, 42, 10) in
  let w_43 = wr(w_42, 43, 32) in
  let w_44 = wr(w_43, 44, 32) in
  let w_45 = wr(w_44, 45, 35) in
  let w_46 = wr(w_45, 46, 32) in
  let w_47 = wr(w_46, 47, 105) in
  let w_48 = wr(w_47, 48, 110) in
  let w_49 = wr(w_48, 49, 110) in
  let w_50 = wr(w_49, 50, 101) in
  let w_51 = wr(w_50, 51, 114) in
  let w_52 = wr(w_51, 52, 10) in
  let w_53 = wr(w_52, 53, 32) in
  let w_54 = wr(w_53, 54, 32) in
  let w_55 = wr(w_54, 55, 120) in
  let w_56 = wr(w_55, 56, 32) in
  let w_57 = wr(w_56, 57, 61) in
  let w_58 = wr(w_57, 58, 32) in
  let w_59 = wr(w_58, 59, 34) in
  let w_60 = wr(w_59, 60, 47) in
  let w_61 = wr(w_60, 61, 47) in
  let w_62 = wr(w_61, 62, 32) in
  let w_63 = wr(w_62, 63, 108) in
  let w_64 = wr(w_63, 64, 105) in
  let w_65 = wr(w_64, 65, 116) in
  let w_66 = wr(w_65, 66, 101) in
  let w_67 = wr(w_66, 67, 114) in
  let w_68 = wr(w_67, 68, 97) in
  let w_69 = wr(w_68, 69, 108) in
  let w_70 = wr(w_69, 70, 34) in
  let w_71 = wr(w_70, 71, 10) in
  let w_72 = wr(w_71, 72, 125) in
  let w_73 = wr(w_72, 73, 10) in
  let res = validate_buf(w_73, 74) in
  let ec = rd(res, 1025) in
  record_test(res, 16, ec == 0 ? 1 : 0);

fn test_17(s:ints) -> ints =
  let w_0 = wr(s, 0, 116) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 108) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 109) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 116) in
  let w_7 = wr(w_6, 7, 114) in
  let w_8 = wr(w_7, 8, 121) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 123) in
  let w_11 = wr(w_10, 11, 10) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 109) in
  let w_15 = wr(w_14, 15, 101) in
  let w_16 = wr(w_15, 16, 116) in
  let w_17 = wr(w_16, 17, 97) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 61) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 123) in
  let w_22 = wr(w_21, 22, 32) in
  let w_23 = wr(w_22, 23, 107) in
  let w_24 = wr(w_23, 24, 32) in
  let w_25 = wr(w_24, 25, 61) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 34) in
  let w_28 = wr(w_27, 28, 123) in
  let w_29 = wr(w_28, 29, 98) in
  let w_30 = wr(w_29, 30, 114) in
  let w_31 = wr(w_30, 31, 97) in
  let w_32 = wr(w_31, 32, 99) in
  let w_33 = wr(w_32, 33, 101) in
  let w_34 = wr(w_33, 34, 115) in
  let w_35 = wr(w_34, 35, 125) in
  let w_36 = wr(w_35, 36, 34) in
  let w_37 = wr(w_36, 37, 32) in
  let w_38 = wr(w_37, 38, 125) in
  let w_39 = wr(w_38, 39, 10) in
  let w_40 = wr(w_39, 40, 125) in
  let w_41 = wr(w_40, 41, 10) in
  let res = validate_buf(w_41, 42) in
  let ec = rd(res, 1025) in
  record_test(res, 17, ec == 0 ? 1 : 0);

fn test_18(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 100) in
  let w_3 = wr(w_2, 3, 95) in
  let w_4 = wr(w_3, 4, 102) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 61) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 47) in
  let w_13 = wr(w_12, 13, 118) in
  let w_14 = wr(w_13, 14, 97) in
  let w_15 = wr(w_14, 15, 114) in
  let w_16 = wr(w_15, 16, 47) in
  let w_17 = wr(w_16, 17, 114) in
  let w_18 = wr(w_17, 18, 117) in
  let w_19 = wr(w_18, 19, 110) in
  let w_20 = wr(w_19, 20, 47) in
  let w_21 = wr(w_20, 21, 92) in
  let w_22 = wr(w_21, 22, 34) in
  let w_23 = wr(w_22, 23, 118) in
  let w_24 = wr(w_23, 24, 97) in
  let w_25 = wr(w_24, 25, 92) in
  let w_26 = wr(w_25, 26, 34) in
  let w_27 = wr(w_26, 27, 46) in
  let w_28 = wr(w_27, 28, 112) in
  let w_29 = wr(w_28, 29, 105) in
  let w_30 = wr(w_29, 30, 100) in
  let w_31 = wr(w_30, 31, 34) in
  let w_32 = wr(w_31, 32, 10) in
  let res = validate_buf(w_32, 33) in
  let ec = rd(res, 1025) in
  record_test(res, 18, ec == 0 ? 1 : 0);

fn test_19(s:ints) -> ints =
  let res = validate_buf(s, 0) in
  let ec = rd(res, 1025) in
  record_test(res, 19, ec == 0 ? 1 : 0);

fn test_20(s:ints) -> ints =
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
  record_test(res, 20, ec == 0 ? 1 : 0);

fn test_21(s:ints) -> ints =
  let w_0 = wr(s, 0, 101) in
  let w_1 = wr(w_0, 1, 120) in
  let w_2 = wr(w_1, 2, 105) in
  let w_3 = wr(w_2, 3, 116) in
  let w_4 = wr(w_3, 4, 95) in
  let w_5 = wr(w_4, 5, 97) in
  let w_6 = wr(w_5, 6, 102) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 101) in
  let w_9 = wr(w_8, 9, 114) in
  let w_10 = wr(w_9, 10, 95) in
  let w_11 = wr(w_10, 11, 97) in
  let w_12 = wr(w_11, 12, 117) in
  let w_13 = wr(w_12, 13, 116) in
  let w_14 = wr(w_13, 14, 104) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 61) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 116) in
  let w_19 = wr(w_18, 19, 114) in
  let w_20 = wr(w_19, 20, 117) in
  let w_21 = wr(w_20, 21, 101) in
  let res = validate_buf(w_21, 22) in
  let ec = rd(res, 1025) in
  record_test(res, 21, ec == 0 ? 1 : 0);

fn test_22(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 100) in
  let w_3 = wr(w_2, 3, 95) in
  let w_4 = wr(w_3, 4, 102) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 61) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 32) in
  let w_15 = wr(w_14, 15, 34) in
  let w_16 = wr(w_15, 16, 46) in
  let w_17 = wr(w_16, 17, 47) in
  let w_18 = wr(w_17, 18, 97) in
  let w_19 = wr(w_18, 19, 46) in
  let w_20 = wr(w_19, 20, 112) in
  let w_21 = wr(w_20, 21, 105) in
  let w_22 = wr(w_21, 22, 100) in
  let w_23 = wr(w_22, 23, 34) in
  let w_24 = wr(w_23, 24, 10) in
  let res = validate_buf(w_24, 25) in
  let ec = rd(res, 1025) in
  record_test(res, 22, ec == 0 ? 1 : 0);

fn test_23(s:ints) -> ints =
  let w_0 = wr(s, 0, 9) in
  let w_1 = wr(w_0, 1, 118) in
  let w_2 = wr(w_1, 2, 97) in
  let w_3 = wr(w_2, 3, 117) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 116) in
  let w_6 = wr(w_5, 6, 9) in
  let w_7 = wr(w_6, 7, 123) in
  let w_8 = wr(w_7, 8, 9) in
  let w_9 = wr(w_8, 9, 10) in
  let w_10 = wr(w_9, 10, 9) in
  let w_11 = wr(w_10, 11, 9) in
  let w_12 = wr(w_11, 12, 116) in
  let w_13 = wr(w_12, 13, 108) in
  let w_14 = wr(w_13, 14, 115) in
  let w_15 = wr(w_14, 15, 95) in
  let w_16 = wr(w_15, 16, 115) in
  let w_17 = wr(w_16, 17, 107) in
  let w_18 = wr(w_17, 18, 105) in
  let w_19 = wr(w_18, 19, 112) in
  let w_20 = wr(w_19, 20, 95) in
  let w_21 = wr(w_20, 21, 118) in
  let w_22 = wr(w_21, 22, 101) in
  let w_23 = wr(w_22, 23, 114) in
  let w_24 = wr(w_23, 24, 105) in
  let w_25 = wr(w_24, 25, 102) in
  let w_26 = wr(w_25, 26, 121) in
  let w_27 = wr(w_26, 27, 32) in
  let w_28 = wr(w_27, 28, 61) in
  let w_29 = wr(w_28, 29, 32) in
  let w_30 = wr(w_29, 30, 102) in
  let w_31 = wr(w_30, 31, 97) in
  let w_32 = wr(w_31, 32, 108) in
  let w_33 = wr(w_32, 33, 115) in
  let w_34 = wr(w_33, 34, 101) in
  let w_35 = wr(w_34, 35, 10) in
  let w_36 = wr(w_35, 36, 9) in
  let w_37 = wr(w_36, 37, 125) in
  let w_38 = wr(w_37, 38, 10) in
  let res = validate_buf(w_38, 39) in
  let ec = rd(res, 1025) in
  record_test(res, 23, ec == 0 ? 1 : 0);

fn test_24(s:ints) -> ints =
  let w_0 = wr(s, 0, 97) in
  let w_1 = wr(w_0, 1, 117) in
  let w_2 = wr(w_1, 2, 116) in
  let w_3 = wr(w_2, 3, 111) in
  let w_4 = wr(w_3, 4, 95) in
  let w_5 = wr(w_4, 5, 97) in
  let w_6 = wr(w_5, 6, 117) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 104) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 123) in
  let w_11 = wr(w_10, 11, 125) in
  let w_12 = wr(w_11, 12, 10) in
  let w_13 = wr(w_12, 13, 97) in
  let w_14 = wr(w_13, 14, 117) in
  let w_15 = wr(w_14, 15, 116) in
  let w_16 = wr(w_15, 16, 111) in
  let w_17 = wr(w_16, 17, 95) in
  let w_18 = wr(w_17, 18, 97) in
  let w_19 = wr(w_18, 19, 117) in
  let w_20 = wr(w_19, 20, 116) in
  let w_21 = wr(w_20, 21, 104) in
  let w_22 = wr(w_21, 22, 32) in
  let w_23 = wr(w_22, 23, 123) in
  let w_24 = wr(w_23, 24, 125) in
  let w_25 = wr(w_24, 25, 10) in
  let res = validate_buf(w_25, 26) in
  let ec = rd(res, 1025) in
  record_test(res, 24, ec != 0 ? 1 : 0);

fn test_25(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 99) in
  let w_3 = wr(w_2, 3, 104) in
  let w_4 = wr(w_3, 4, 101) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 123) in
  let w_7 = wr(w_6, 7, 125) in
  let w_8 = wr(w_7, 8, 10) in
  let w_9 = wr(w_8, 9, 99) in
  let w_10 = wr(w_9, 10, 97) in
  let w_11 = wr(w_10, 11, 99) in
  let w_12 = wr(w_11, 12, 104) in
  let w_13 = wr(w_12, 13, 101) in
  let w_14 = wr(w_13, 14, 32) in
  let w_15 = wr(w_14, 15, 123) in
  let w_16 = wr(w_15, 16, 125) in
  let w_17 = wr(w_16, 17, 10) in
  let res = validate_buf(w_17, 18) in
  let ec = rd(res, 1025) in
  record_test(res, 25, ec != 0 ? 1 : 0);

fn test_26(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 116) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 123) in
  let w_7 = wr(w_6, 7, 125) in
  let w_8 = wr(w_7, 8, 10) in
  let w_9 = wr(w_8, 9, 118) in
  let w_10 = wr(w_9, 10, 97) in
  let w_11 = wr(w_10, 11, 117) in
  let w_12 = wr(w_11, 12, 108) in
  let w_13 = wr(w_12, 13, 116) in
  let w_14 = wr(w_13, 14, 32) in
  let w_15 = wr(w_14, 15, 123) in
  let w_16 = wr(w_15, 16, 125) in
  let w_17 = wr(w_16, 17, 10) in
  let res = validate_buf(w_17, 18) in
  let ec = rd(res, 1025) in
  record_test(res, 26, ec != 0 ? 1 : 0);

fn test_27(s:ints) -> ints =
  let w_0 = wr(s, 0, 116) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 108) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 109) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 116) in
  let w_7 = wr(w_6, 7, 114) in
  let w_8 = wr(w_7, 8, 121) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 123) in
  let w_11 = wr(w_10, 11, 125) in
  let w_12 = wr(w_11, 12, 10) in
  let w_13 = wr(w_12, 13, 116) in
  let w_14 = wr(w_13, 14, 101) in
  let w_15 = wr(w_14, 15, 108) in
  let w_16 = wr(w_15, 16, 101) in
  let w_17 = wr(w_16, 17, 109) in
  let w_18 = wr(w_17, 18, 101) in
  let w_19 = wr(w_18, 19, 116) in
  let w_20 = wr(w_19, 20, 114) in
  let w_21 = wr(w_20, 21, 121) in
  let w_22 = wr(w_21, 22, 32) in
  let w_23 = wr(w_22, 23, 123) in
  let w_24 = wr(w_23, 24, 125) in
  let w_25 = wr(w_24, 25, 10) in
  let res = validate_buf(w_25, 26) in
  let ec = rd(res, 1025) in
  record_test(res, 27, ec != 0 ? 1 : 0);

fn test_28(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 100) in
  let w_3 = wr(w_2, 3, 95) in
  let w_4 = wr(w_3, 4, 102) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 61) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 97) in
  let w_13 = wr(w_12, 13, 34) in
  let w_14 = wr(w_13, 14, 10) in
  let w_15 = wr(w_14, 15, 112) in
  let w_16 = wr(w_15, 16, 105) in
  let w_17 = wr(w_16, 17, 100) in
  let w_18 = wr(w_17, 18, 95) in
  let w_19 = wr(w_18, 19, 102) in
  let w_20 = wr(w_19, 20, 105) in
  let w_21 = wr(w_20, 21, 108) in
  let w_22 = wr(w_21, 22, 101) in
  let w_23 = wr(w_22, 23, 32) in
  let w_24 = wr(w_23, 24, 61) in
  let w_25 = wr(w_24, 25, 32) in
  let w_26 = wr(w_25, 26, 34) in
  let w_27 = wr(w_26, 27, 98) in
  let w_28 = wr(w_27, 28, 34) in
  let w_29 = wr(w_28, 29, 10) in
  let res = validate_buf(w_29, 30) in
  let ec = rd(res, 1025) in
  record_test(res, 28, ec != 0 ? 1 : 0);

fn test_29(s:ints) -> ints =
  let w_0 = wr(s, 0, 101) in
  let w_1 = wr(w_0, 1, 120) in
  let w_2 = wr(w_1, 2, 105) in
  let w_3 = wr(w_2, 3, 116) in
  let w_4 = wr(w_3, 4, 95) in
  let w_5 = wr(w_4, 5, 97) in
  let w_6 = wr(w_5, 6, 102) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 101) in
  let w_9 = wr(w_8, 9, 114) in
  let w_10 = wr(w_9, 10, 95) in
  let w_11 = wr(w_10, 11, 97) in
  let w_12 = wr(w_11, 12, 117) in
  let w_13 = wr(w_12, 13, 116) in
  let w_14 = wr(w_13, 14, 104) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 61) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 116) in
  let w_19 = wr(w_18, 19, 114) in
  let w_20 = wr(w_19, 20, 117) in
  let w_21 = wr(w_20, 21, 101) in
  let w_22 = wr(w_21, 22, 10) in
  let w_23 = wr(w_22, 23, 101) in
  let w_24 = wr(w_23, 24, 120) in
  let w_25 = wr(w_24, 25, 105) in
  let w_26 = wr(w_25, 26, 116) in
  let w_27 = wr(w_26, 27, 95) in
  let w_28 = wr(w_27, 28, 97) in
  let w_29 = wr(w_28, 29, 102) in
  let w_30 = wr(w_29, 30, 116) in
  let w_31 = wr(w_30, 31, 101) in
  let w_32 = wr(w_31, 32, 114) in
  let w_33 = wr(w_32, 33, 95) in
  let w_34 = wr(w_33, 34, 97) in
  let w_35 = wr(w_34, 35, 117) in
  let w_36 = wr(w_35, 36, 116) in
  let w_37 = wr(w_36, 37, 104) in
  let w_38 = wr(w_37, 38, 32) in
  let w_39 = wr(w_38, 39, 61) in
  let w_40 = wr(w_39, 40, 32) in
  let w_41 = wr(w_40, 41, 102) in
  let w_42 = wr(w_41, 42, 97) in
  let w_43 = wr(w_42, 43, 108) in
  let w_44 = wr(w_43, 44, 115) in
  let w_45 = wr(w_44, 45, 101) in
  let w_46 = wr(w_45, 46, 10) in
  let res = validate_buf(w_46, 47) in
  let ec = rd(res, 1025) in
  record_test(res, 29, ec != 0 ? 1 : 0);

fn test_30(s:ints) -> ints =
  let w_0 = wr(s, 0, 97) in
  let w_1 = wr(w_0, 1, 117) in
  let w_2 = wr(w_1, 2, 116) in
  let w_3 = wr(w_2, 3, 111) in
  let w_4 = wr(w_3, 4, 95) in
  let w_5 = wr(w_4, 5, 97) in
  let w_6 = wr(w_5, 6, 117) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 104) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 108) in
  let w_12 = wr(w_11, 12, 98) in
  let w_13 = wr(w_12, 13, 108) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 123) in
  let w_17 = wr(w_16, 17, 125) in
  let w_18 = wr(w_17, 18, 10) in
  let res = validate_buf(w_18, 19) in
  let ec = rd(res, 1025) in
  record_test(res, 30, ec != 0 ? 1 : 0);

fn test_31(s:ints) -> ints =
  let w_0 = wr(s, 0, 99) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 99) in
  let w_3 = wr(w_2, 3, 104) in
  let w_4 = wr(w_3, 4, 101) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 34) in
  let w_7 = wr(w_6, 7, 108) in
  let w_8 = wr(w_7, 8, 98) in
  let w_9 = wr(w_8, 9, 108) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 123) in
  let w_13 = wr(w_12, 13, 125) in
  let w_14 = wr(w_13, 14, 10) in
  let res = validate_buf(w_14, 15) in
  let ec = rd(res, 1025) in
  record_test(res, 31, ec != 0 ? 1 : 0);

fn test_32(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 116) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 34) in
  let w_7 = wr(w_6, 7, 108) in
  let w_8 = wr(w_7, 8, 98) in
  let w_9 = wr(w_8, 9, 108) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 123) in
  let w_13 = wr(w_12, 13, 125) in
  let w_14 = wr(w_13, 14, 10) in
  let res = validate_buf(w_14, 15) in
  let ec = rd(res, 1025) in
  record_test(res, 32, ec != 0 ? 1 : 0);

fn test_33(s:ints) -> ints =
  let w_0 = wr(s, 0, 116) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 108) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 109) in
  let w_5 = wr(w_4, 5, 101) in
  let w_6 = wr(w_5, 6, 116) in
  let w_7 = wr(w_6, 7, 114) in
  let w_8 = wr(w_7, 8, 121) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 108) in
  let w_12 = wr(w_11, 12, 98) in
  let w_13 = wr(w_12, 13, 108) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 123) in
  let w_17 = wr(w_16, 17, 125) in
  let w_18 = wr(w_17, 18, 10) in
  let res = validate_buf(w_18, 19) in
  let ec = rd(res, 1025) in
  record_test(res, 33, ec != 0 ? 1 : 0);

fn test_34(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 116) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 61) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 49) in
  let w_9 = wr(w_8, 9, 10) in
  let res = validate_buf(w_9, 10) in
  let ec = rd(res, 1025) in
  record_test(res, 34, ec != 0 ? 1 : 0);

fn test_35(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 100) in
  let w_3 = wr(w_2, 3, 95) in
  let w_4 = wr(w_3, 4, 102) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 123) in
  let w_10 = wr(w_9, 10, 125) in
  let w_11 = wr(w_10, 11, 10) in
  let res = validate_buf(w_11, 12) in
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
  record_test(res, 36, ec != 0 ? 1 : 0);

fn test_37(s:ints) -> ints =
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
  record_test(res, 37, ec != 0 ? 1 : 0);

fn test_38(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 116) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 123) in
  let w_7 = wr(w_6, 7, 10) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 120) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 61) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 49) in
  let w_15 = wr(w_14, 15, 10) in
  let res = validate_buf(w_15, 16) in
  let ec = rd(res, 1025) in
  record_test(res, 38, ec != 0 ? 1 : 0);

fn test_39(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 116) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 123) in
  let w_7 = wr(w_6, 7, 10) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 120) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 61) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 117) in
  let w_16 = wr(w_15, 16, 110) in
  let w_17 = wr(w_16, 17, 99) in
  let w_18 = wr(w_17, 18, 108) in
  let w_19 = wr(w_18, 19, 111) in
  let w_20 = wr(w_19, 20, 115) in
  let w_21 = wr(w_20, 21, 101) in
  let w_22 = wr(w_21, 22, 100) in
  let w_23 = wr(w_22, 23, 10) in
  let w_24 = wr(w_23, 24, 125) in
  let w_25 = wr(w_24, 25, 10) in
  let res = validate_buf(w_25, 26) in
  let ec = rd(res, 1025) in
  record_test(res, 39, ec != 0 ? 1 : 0);

fn test_40(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 116) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 123) in
  let w_7 = wr(w_6, 7, 10) in
  let w_8 = wr(w_7, 8, 125) in
  let w_9 = wr(w_8, 9, 10) in
  let w_10 = wr(w_9, 10, 125) in
  let w_11 = wr(w_10, 11, 10) in
  let res = validate_buf(w_11, 12) in
  let ec = rd(res, 1025) in
  record_test(res, 40, ec != 0 ? 1 : 0);

fn test_41(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 117) in
  let w_3 = wr(w_2, 3, 108) in
  let w_4 = wr(w_3, 4, 116) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 123) in
  let w_7 = wr(w_6, 7, 13) in
  let w_8 = wr(w_7, 8, 125) in
  let w_9 = wr(w_8, 9, 10) in
  let res = validate_buf(w_9, 10) in
  let ec = rd(res, 1025) in
  record_test(res, 41, ec != 0 ? 1 : 0);

fn test_42(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 100) in
  let w_3 = wr(w_2, 3, 95) in
  let w_4 = wr(w_3, 4, 102) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 61) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 0) in
  let w_12 = wr(w_11, 12, 34) in
  let w_13 = wr(w_12, 13, 97) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 10) in
  let res = validate_buf(w_15, 16) in
  let ec = rd(res, 1025) in
  record_test(res, 42, ec != 0 ? 1 : 0);

fn test_43(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 105) in
  let w_2 = wr(w_1, 2, 100) in
  let w_3 = wr(w_2, 3, 95) in
  let w_4 = wr(w_3, 4, 102) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 61) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 127) in
  let w_12 = wr(w_11, 12, 34) in
  let w_13 = wr(w_12, 13, 97) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 10) in
  let res = validate_buf(w_15, 16) in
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
  let h7 = wr(h6, 7943, 1447122260) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  wr(r3, 7936, passed == 44 ? 1 : 0);
