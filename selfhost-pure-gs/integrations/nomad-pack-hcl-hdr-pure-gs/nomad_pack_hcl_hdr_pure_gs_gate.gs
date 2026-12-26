// Standalone pure-GS zero-libc HashiCorp Nomad Pack metadata.hcl HCL2 validator
// Subsystem: selfhost-pure-gs/integrations/nomad-pack-hcl-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..1023     input bytes
//   1024..1034  parser state scalars
//   1040..1048  singleton seen flags (9 slots)
//   7936..7943  output header (pass_all, passed, total, 999, 1, 1, 1, 0x4e504b31)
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
  (kl == 3 && c0 == 97 && c1 == 112 && c2 == 112) ? 0 :
  (kl == 4 && c0 == 112 && c1 == 97 && c2 == 99 && c3 == 107) ? 1 :
  (kl == 11 && c0 == 105 && c1 == 110 && c2 == 116 && c3 == 101 && c4 == 103 && c5 == 114 && c6 == 97 && c7 == 116 && c8 == 105 && c9 == 111 && c10 == 110) ? 2 :
  (kl == 8 && c0 == 114 && c1 == 101 && c2 == 103 && c3 == 105 && c4 == 115 && c5 == 116 && c6 == 114 && c7 == 121) ? 3 :
  (kl == 8 && c0 == 118 && c1 == 97 && c2 == 114 && c3 == 105 && c4 == 97 && c5 == 98 && c6 == 108 && c7 == 101) ? 4 :
  (kl == 4 && c0 == 110 && c1 == 97 && c2 == 109 && c3 == 101) ? 5 :
  (kl == 11 && c0 == 100 && c1 == 101 && c2 == 115 && c3 == 99 && c4 == 114 && c5 == 105 && c6 == 112 && c7 == 116 && c8 == 105 && c9 == 111 && c10 == 110) ? 6 :
  (kl == 7 && c0 == 118 && c1 == 101 && c2 == 114 && c3 == 115 && c4 == 105 && c5 == 111 && c6 == 110) ? 7 :
  (kl == 3 && c0 == 117 && c1 == 114 && c2 == 108) ? 8 :
  (kl == 6 && c0 == 97 && c1 == 117 && c2 == 116 && c3 == 104 && c4 == 111 && c5 == 114) ? 9 :
  -1;

fn item_kind(iid:int) -> int =
  iid == 0 ? 1 :
  iid == 1 ? 1 :
  iid == 2 ? 1 :
  iid == 3 ? 1 :
  iid == 4 ? 5 :
  iid == 5 ? 3 :
  iid == 6 ? 3 :
  iid == 7 ? 3 :
  iid == 8 ? 3 :
  iid == 9 ? 3 :
  0;

fn item_slot(iid:int) -> int =
  iid == 0 ? 0 :
  iid == 1 ? 1 :
  iid == 2 ? 2 :
  iid == 3 ? 3 :
  iid == 4 ? -1 :
  iid == 5 ? 4 :
  iid == 6 ? 5 :
  iid == 7 ? 6 :
  iid == 8 ? 7 :
  iid == 9 ? 8 :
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
  let z8 = wr(z7, 1048, 0) in
  z8;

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
  let w_1 = wr(w_0, 1, 112) in
  let w_2 = wr(w_1, 2, 112) in
  let w_3 = wr(w_2, 3, 32) in
  let w_4 = wr(w_3, 4, 123) in
  let w_5 = wr(w_4, 5, 10) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 117) in
  let w_9 = wr(w_8, 9, 114) in
  let w_10 = wr(w_9, 10, 108) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 61) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 104) in
  let w_16 = wr(w_15, 16, 116) in
  let w_17 = wr(w_16, 17, 116) in
  let w_18 = wr(w_17, 18, 112) in
  let w_19 = wr(w_18, 19, 115) in
  let w_20 = wr(w_19, 20, 58) in
  let w_21 = wr(w_20, 21, 47) in
  let w_22 = wr(w_21, 22, 47) in
  let w_23 = wr(w_22, 23, 101) in
  let w_24 = wr(w_23, 24, 120) in
  let w_25 = wr(w_24, 25, 97) in
  let w_26 = wr(w_25, 26, 109) in
  let w_27 = wr(w_26, 27, 112) in
  let w_28 = wr(w_27, 28, 108) in
  let w_29 = wr(w_28, 29, 101) in
  let w_30 = wr(w_29, 30, 46) in
  let w_31 = wr(w_30, 31, 99) in
  let w_32 = wr(w_31, 32, 111) in
  let w_33 = wr(w_32, 33, 109) in
  let w_34 = wr(w_33, 34, 34) in
  let w_35 = wr(w_34, 35, 10) in
  let w_36 = wr(w_35, 36, 125) in
  let w_37 = wr(w_36, 37, 10) in
  let res = validate_buf(w_37, 38) in
  let ec = rd(res, 1025) in
  record_test(res, 0, ec == 0 ? 1 : 0);

fn test_1(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 99) in
  let w_3 = wr(w_2, 3, 107) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 123) in
  let w_6 = wr(w_5, 6, 10) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 110) in
  let w_10 = wr(w_9, 10, 97) in
  let w_11 = wr(w_10, 11, 109) in
  let w_12 = wr(w_11, 12, 101) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 61) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 34) in
  let w_17 = wr(w_16, 17, 104) in
  let w_18 = wr(w_17, 18, 101) in
  let w_19 = wr(w_18, 19, 108) in
  let w_20 = wr(w_19, 20, 108) in
  let w_21 = wr(w_20, 21, 111) in
  let w_22 = wr(w_21, 22, 34) in
  let w_23 = wr(w_22, 23, 10) in
  let w_24 = wr(w_23, 24, 125) in
  let w_25 = wr(w_24, 25, 10) in
  let res = validate_buf(w_25, 26) in
  let ec = rd(res, 1025) in
  record_test(res, 1, ec == 0 ? 1 : 0);

fn test_2(s:ints) -> ints =
  let w_0 = wr(s, 0, 105) in
  let w_1 = wr(w_0, 1, 110) in
  let w_2 = wr(w_1, 2, 116) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 103) in
  let w_5 = wr(w_4, 5, 114) in
  let w_6 = wr(w_5, 6, 97) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 105) in
  let w_9 = wr(w_8, 9, 111) in
  let w_10 = wr(w_9, 10, 110) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 123) in
  let w_13 = wr(w_12, 13, 10) in
  let w_14 = wr(w_13, 14, 32) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 105) in
  let w_17 = wr(w_16, 17, 100) in
  let w_18 = wr(w_17, 18, 101) in
  let w_19 = wr(w_18, 19, 110) in
  let w_20 = wr(w_19, 20, 116) in
  let w_21 = wr(w_20, 21, 105) in
  let w_22 = wr(w_21, 22, 102) in
  let w_23 = wr(w_22, 23, 105) in
  let w_24 = wr(w_23, 24, 101) in
  let w_25 = wr(w_24, 25, 114) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 61) in
  let w_28 = wr(w_27, 28, 32) in
  let w_29 = wr(w_28, 29, 34) in
  let w_30 = wr(w_29, 30, 110) in
  let w_31 = wr(w_30, 31, 111) in
  let w_32 = wr(w_31, 32, 109) in
  let w_33 = wr(w_32, 33, 97) in
  let w_34 = wr(w_33, 34, 100) in
  let w_35 = wr(w_34, 35, 47) in
  let w_36 = wr(w_35, 36, 104) in
  let w_37 = wr(w_36, 37, 101) in
  let w_38 = wr(w_37, 38, 108) in
  let w_39 = wr(w_38, 39, 108) in
  let w_40 = wr(w_39, 40, 111) in
  let w_41 = wr(w_40, 41, 34) in
  let w_42 = wr(w_41, 42, 10) in
  let w_43 = wr(w_42, 43, 125) in
  let w_44 = wr(w_43, 44, 10) in
  let res = validate_buf(w_44, 45) in
  let ec = rd(res, 1025) in
  record_test(res, 2, ec == 0 ? 1 : 0);

fn test_3(s:ints) -> ints =
  let w_0 = wr(s, 0, 114) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 103) in
  let w_3 = wr(w_2, 3, 105) in
  let w_4 = wr(w_3, 4, 115) in
  let w_5 = wr(w_4, 5, 116) in
  let w_6 = wr(w_5, 6, 114) in
  let w_7 = wr(w_6, 7, 121) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 123) in
  let w_10 = wr(w_9, 10, 10) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 110) in
  let w_14 = wr(w_13, 14, 97) in
  let w_15 = wr(w_14, 15, 109) in
  let w_16 = wr(w_15, 16, 101) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 61) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 34) in
  let w_21 = wr(w_20, 21, 100) in
  let w_22 = wr(w_21, 22, 101) in
  let w_23 = wr(w_22, 23, 102) in
  let w_24 = wr(w_23, 24, 97) in
  let w_25 = wr(w_24, 25, 117) in
  let w_26 = wr(w_25, 26, 108) in
  let w_27 = wr(w_26, 27, 116) in
  let w_28 = wr(w_27, 28, 34) in
  let w_29 = wr(w_28, 29, 10) in
  let w_30 = wr(w_29, 30, 125) in
  let w_31 = wr(w_30, 31, 10) in
  let res = validate_buf(w_31, 32) in
  let ec = rd(res, 1025) in
  record_test(res, 3, ec == 0 ? 1 : 0);

fn test_4(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 105) in
  let w_4 = wr(w_3, 4, 97) in
  let w_5 = wr(w_4, 5, 98) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 114) in
  let w_11 = wr(w_10, 11, 101) in
  let w_12 = wr(w_11, 12, 103) in
  let w_13 = wr(w_12, 13, 105) in
  let w_14 = wr(w_13, 14, 111) in
  let w_15 = wr(w_14, 15, 110) in
  let w_16 = wr(w_15, 16, 34) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 123) in
  let w_19 = wr(w_18, 19, 10) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 116) in
  let w_23 = wr(w_22, 23, 121) in
  let w_24 = wr(w_23, 24, 112) in
  let w_25 = wr(w_24, 25, 101) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 61) in
  let w_28 = wr(w_27, 28, 32) in
  let w_29 = wr(w_28, 29, 115) in
  let w_30 = wr(w_29, 30, 116) in
  let w_31 = wr(w_30, 31, 114) in
  let w_32 = wr(w_31, 32, 105) in
  let w_33 = wr(w_32, 33, 110) in
  let w_34 = wr(w_33, 34, 103) in
  let w_35 = wr(w_34, 35, 10) in
  let w_36 = wr(w_35, 36, 125) in
  let w_37 = wr(w_36, 37, 10) in
  let res = validate_buf(w_37, 38) in
  let ec = rd(res, 1025) in
  record_test(res, 4, ec == 0 ? 1 : 0);

fn test_5(s:ints) -> ints =
  let w_0 = wr(s, 0, 110) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 109) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 61) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 104) in
  let w_9 = wr(w_8, 9, 101) in
  let w_10 = wr(w_9, 10, 108) in
  let w_11 = wr(w_10, 11, 108) in
  let w_12 = wr(w_11, 12, 111) in
  let w_13 = wr(w_12, 13, 34) in
  let w_14 = wr(w_13, 14, 10) in
  let res = validate_buf(w_14, 15) in
  let ec = rd(res, 1025) in
  record_test(res, 5, ec == 0 ? 1 : 0);

fn test_6(s:ints) -> ints =
  let w_0 = wr(s, 0, 100) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 115) in
  let w_3 = wr(w_2, 3, 99) in
  let w_4 = wr(w_3, 4, 114) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 112) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 105) in
  let w_9 = wr(w_8, 9, 111) in
  let w_10 = wr(w_9, 10, 110) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 61) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 78) in
  let w_16 = wr(w_15, 16, 111) in
  let w_17 = wr(w_16, 17, 109) in
  let w_18 = wr(w_17, 18, 97) in
  let w_19 = wr(w_18, 19, 100) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 112) in
  let w_22 = wr(w_21, 22, 97) in
  let w_23 = wr(w_22, 23, 99) in
  let w_24 = wr(w_23, 24, 107) in
  let w_25 = wr(w_24, 25, 34) in
  let w_26 = wr(w_25, 26, 10) in
  let res = validate_buf(w_26, 27) in
  let ec = rd(res, 1025) in
  record_test(res, 6, ec == 0 ? 1 : 0);

fn test_7(s:ints) -> ints =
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
  let w_13 = wr(w_12, 13, 49) in
  let w_14 = wr(w_13, 14, 46) in
  let w_15 = wr(w_14, 15, 48) in
  let w_16 = wr(w_15, 16, 34) in
  let w_17 = wr(w_16, 17, 10) in
  let res = validate_buf(w_17, 18) in
  let ec = rd(res, 1025) in
  record_test(res, 7, ec == 0 ? 1 : 0);

fn test_8(s:ints) -> ints =
  let w_0 = wr(s, 0, 117) in
  let w_1 = wr(w_0, 1, 114) in
  let w_2 = wr(w_1, 2, 108) in
  let w_3 = wr(w_2, 3, 32) in
  let w_4 = wr(w_3, 4, 61) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 34) in
  let w_7 = wr(w_6, 7, 104) in
  let w_8 = wr(w_7, 8, 116) in
  let w_9 = wr(w_8, 9, 116) in
  let w_10 = wr(w_9, 10, 112) in
  let w_11 = wr(w_10, 11, 115) in
  let w_12 = wr(w_11, 12, 58) in
  let w_13 = wr(w_12, 13, 47) in
  let w_14 = wr(w_13, 14, 47) in
  let w_15 = wr(w_14, 15, 103) in
  let w_16 = wr(w_15, 16, 105) in
  let w_17 = wr(w_16, 17, 116) in
  let w_18 = wr(w_17, 18, 104) in
  let w_19 = wr(w_18, 19, 117) in
  let w_20 = wr(w_19, 20, 98) in
  let w_21 = wr(w_20, 21, 46) in
  let w_22 = wr(w_21, 22, 99) in
  let w_23 = wr(w_22, 23, 111) in
  let w_24 = wr(w_23, 24, 109) in
  let w_25 = wr(w_24, 25, 47) in
  let w_26 = wr(w_25, 26, 104) in
  let w_27 = wr(w_26, 27, 97) in
  let w_28 = wr(w_27, 28, 115) in
  let w_29 = wr(w_28, 29, 104) in
  let w_30 = wr(w_29, 30, 105) in
  let w_31 = wr(w_30, 31, 99) in
  let w_32 = wr(w_31, 32, 111) in
  let w_33 = wr(w_32, 33, 114) in
  let w_34 = wr(w_33, 34, 112) in
  let w_35 = wr(w_34, 35, 47) in
  let w_36 = wr(w_35, 36, 110) in
  let w_37 = wr(w_36, 37, 111) in
  let w_38 = wr(w_37, 38, 109) in
  let w_39 = wr(w_38, 39, 97) in
  let w_40 = wr(w_39, 40, 100) in
  let w_41 = wr(w_40, 41, 45) in
  let w_42 = wr(w_41, 42, 112) in
  let w_43 = wr(w_42, 43, 97) in
  let w_44 = wr(w_43, 44, 99) in
  let w_45 = wr(w_44, 45, 107) in
  let w_46 = wr(w_45, 46, 34) in
  let w_47 = wr(w_46, 47, 10) in
  let res = validate_buf(w_47, 48) in
  let ec = rd(res, 1025) in
  record_test(res, 8, ec == 0 ? 1 : 0);

fn test_9(s:ints) -> ints =
  let w_0 = wr(s, 0, 97) in
  let w_1 = wr(w_0, 1, 117) in
  let w_2 = wr(w_1, 2, 116) in
  let w_3 = wr(w_2, 3, 104) in
  let w_4 = wr(w_3, 4, 111) in
  let w_5 = wr(w_4, 5, 114) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 61) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 72) in
  let w_11 = wr(w_10, 11, 97) in
  let w_12 = wr(w_11, 12, 115) in
  let w_13 = wr(w_12, 13, 104) in
  let w_14 = wr(w_13, 14, 105) in
  let w_15 = wr(w_14, 15, 67) in
  let w_16 = wr(w_15, 16, 111) in
  let w_17 = wr(w_16, 17, 114) in
  let w_18 = wr(w_17, 18, 112) in
  let w_19 = wr(w_18, 19, 34) in
  let w_20 = wr(w_19, 20, 10) in
  let res = validate_buf(w_20, 21) in
  let ec = rd(res, 1025) in
  record_test(res, 9, ec == 0 ? 1 : 0);

fn test_10(s:ints) -> ints =
  let w_0 = wr(s, 0, 97) in
  let w_1 = wr(w_0, 1, 112) in
  let w_2 = wr(w_1, 2, 112) in
  let w_3 = wr(w_2, 3, 32) in
  let w_4 = wr(w_3, 4, 123) in
  let w_5 = wr(w_4, 5, 10) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 117) in
  let w_9 = wr(w_8, 9, 114) in
  let w_10 = wr(w_9, 10, 108) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 61) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 104) in
  let w_16 = wr(w_15, 16, 116) in
  let w_17 = wr(w_16, 17, 116) in
  let w_18 = wr(w_17, 18, 112) in
  let w_19 = wr(w_18, 19, 115) in
  let w_20 = wr(w_19, 20, 58) in
  let w_21 = wr(w_20, 21, 47) in
  let w_22 = wr(w_21, 22, 47) in
  let w_23 = wr(w_22, 23, 97) in
  let w_24 = wr(w_23, 24, 112) in
  let w_25 = wr(w_24, 25, 112) in
  let w_26 = wr(w_25, 26, 46) in
  let w_27 = wr(w_26, 27, 105) in
  let w_28 = wr(w_27, 28, 111) in
  let w_29 = wr(w_28, 29, 34) in
  let w_30 = wr(w_29, 30, 10) in
  let w_31 = wr(w_30, 31, 125) in
  let w_32 = wr(w_31, 32, 10) in
  let w_33 = wr(w_32, 33, 112) in
  let w_34 = wr(w_33, 34, 97) in
  let w_35 = wr(w_34, 35, 99) in
  let w_36 = wr(w_35, 36, 107) in
  let w_37 = wr(w_36, 37, 32) in
  let w_38 = wr(w_37, 38, 123) in
  let w_39 = wr(w_38, 39, 10) in
  let w_40 = wr(w_39, 40, 32) in
  let w_41 = wr(w_40, 41, 32) in
  let w_42 = wr(w_41, 42, 110) in
  let w_43 = wr(w_42, 43, 97) in
  let w_44 = wr(w_43, 44, 109) in
  let w_45 = wr(w_44, 45, 101) in
  let w_46 = wr(w_45, 46, 32) in
  let w_47 = wr(w_46, 47, 61) in
  let w_48 = wr(w_47, 48, 32) in
  let w_49 = wr(w_48, 49, 34) in
  let w_50 = wr(w_49, 50, 119) in
  let w_51 = wr(w_50, 51, 101) in
  let w_52 = wr(w_51, 52, 98) in
  let w_53 = wr(w_52, 53, 34) in
  let w_54 = wr(w_53, 54, 10) in
  let w_55 = wr(w_54, 55, 32) in
  let w_56 = wr(w_55, 56, 32) in
  let w_57 = wr(w_56, 57, 118) in
  let w_58 = wr(w_57, 58, 101) in
  let w_59 = wr(w_58, 59, 114) in
  let w_60 = wr(w_59, 60, 115) in
  let w_61 = wr(w_60, 61, 105) in
  let w_62 = wr(w_61, 62, 111) in
  let w_63 = wr(w_62, 63, 110) in
  let w_64 = wr(w_63, 64, 32) in
  let w_65 = wr(w_64, 65, 61) in
  let w_66 = wr(w_65, 66, 32) in
  let w_67 = wr(w_66, 67, 34) in
  let w_68 = wr(w_67, 68, 49) in
  let w_69 = wr(w_68, 69, 46) in
  let w_70 = wr(w_69, 70, 48) in
  let w_71 = wr(w_70, 71, 46) in
  let w_72 = wr(w_71, 72, 48) in
  let w_73 = wr(w_72, 73, 34) in
  let w_74 = wr(w_73, 74, 10) in
  let w_75 = wr(w_74, 75, 125) in
  let w_76 = wr(w_75, 76, 10) in
  let w_77 = wr(w_76, 77, 118) in
  let w_78 = wr(w_77, 78, 97) in
  let w_79 = wr(w_78, 79, 114) in
  let w_80 = wr(w_79, 80, 105) in
  let w_81 = wr(w_80, 81, 97) in
  let w_82 = wr(w_81, 82, 98) in
  let w_83 = wr(w_82, 83, 108) in
  let w_84 = wr(w_83, 84, 101) in
  let w_85 = wr(w_84, 85, 32) in
  let w_86 = wr(w_85, 86, 34) in
  let w_87 = wr(w_86, 87, 97) in
  let w_88 = wr(w_87, 88, 34) in
  let w_89 = wr(w_88, 89, 32) in
  let w_90 = wr(w_89, 90, 123) in
  let w_91 = wr(w_90, 91, 125) in
  let w_92 = wr(w_91, 92, 10) in
  let w_93 = wr(w_92, 93, 118) in
  let w_94 = wr(w_93, 94, 97) in
  let w_95 = wr(w_94, 95, 114) in
  let w_96 = wr(w_95, 96, 105) in
  let w_97 = wr(w_96, 97, 97) in
  let w_98 = wr(w_97, 98, 98) in
  let w_99 = wr(w_98, 99, 108) in
  let w_100 = wr(w_99, 100, 101) in
  let w_101 = wr(w_100, 101, 32) in
  let w_102 = wr(w_101, 102, 34) in
  let w_103 = wr(w_102, 103, 98) in
  let w_104 = wr(w_103, 104, 34) in
  let w_105 = wr(w_104, 105, 32) in
  let w_106 = wr(w_105, 106, 123) in
  let w_107 = wr(w_106, 107, 125) in
  let w_108 = wr(w_107, 108, 10) in
  let res = validate_buf(w_108, 109) in
  let ec = rd(res, 1025) in
  record_test(res, 10, ec == 0 ? 1 : 0);

fn test_11(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 105) in
  let w_4 = wr(w_3, 4, 97) in
  let w_5 = wr(w_4, 5, 98) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 106) in
  let w_11 = wr(w_10, 11, 111) in
  let w_12 = wr(w_11, 12, 98) in
  let w_13 = wr(w_12, 13, 95) in
  let w_14 = wr(w_13, 14, 110) in
  let w_15 = wr(w_14, 15, 97) in
  let w_16 = wr(w_15, 16, 109) in
  let w_17 = wr(w_16, 17, 101) in
  let w_18 = wr(w_17, 18, 34) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 123) in
  let w_21 = wr(w_20, 21, 125) in
  let w_22 = wr(w_21, 22, 10) in
  let w_23 = wr(w_22, 23, 118) in
  let w_24 = wr(w_23, 24, 97) in
  let w_25 = wr(w_24, 25, 114) in
  let w_26 = wr(w_25, 26, 105) in
  let w_27 = wr(w_26, 27, 97) in
  let w_28 = wr(w_27, 28, 98) in
  let w_29 = wr(w_28, 29, 108) in
  let w_30 = wr(w_29, 30, 101) in
  let w_31 = wr(w_30, 31, 32) in
  let w_32 = wr(w_31, 32, 34) in
  let w_33 = wr(w_32, 33, 99) in
  let w_34 = wr(w_33, 34, 111) in
  let w_35 = wr(w_34, 35, 117) in
  let w_36 = wr(w_35, 36, 110) in
  let w_37 = wr(w_36, 37, 116) in
  let w_38 = wr(w_37, 38, 34) in
  let w_39 = wr(w_38, 39, 32) in
  let w_40 = wr(w_39, 40, 123) in
  let w_41 = wr(w_40, 41, 125) in
  let w_42 = wr(w_41, 42, 10) in
  let w_43 = wr(w_42, 43, 118) in
  let w_44 = wr(w_43, 44, 97) in
  let w_45 = wr(w_44, 45, 114) in
  let w_46 = wr(w_45, 46, 105) in
  let w_47 = wr(w_46, 47, 97) in
  let w_48 = wr(w_47, 48, 98) in
  let w_49 = wr(w_48, 49, 108) in
  let w_50 = wr(w_49, 50, 101) in
  let w_51 = wr(w_50, 51, 32) in
  let w_52 = wr(w_51, 52, 34) in
  let w_53 = wr(w_52, 53, 101) in
  let w_54 = wr(w_53, 54, 110) in
  let w_55 = wr(w_54, 55, 118) in
  let w_56 = wr(w_55, 56, 34) in
  let w_57 = wr(w_56, 57, 32) in
  let w_58 = wr(w_57, 58, 123) in
  let w_59 = wr(w_58, 59, 125) in
  let w_60 = wr(w_59, 60, 10) in
  let res = validate_buf(w_60, 61) in
  let ec = rd(res, 1025) in
  record_test(res, 11, ec == 0 ? 1 : 0);

fn test_12(s:ints) -> ints =
  let w_0 = wr(s, 0, 110) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 109) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 61) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 119) in
  let w_9 = wr(w_8, 9, 101) in
  let w_10 = wr(w_9, 10, 98) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 13) in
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
  let w_25 = wr(w_24, 25, 48) in
  let w_26 = wr(w_25, 26, 46) in
  let w_27 = wr(w_26, 27, 50) in
  let w_28 = wr(w_27, 28, 46) in
  let w_29 = wr(w_28, 29, 48) in
  let w_30 = wr(w_29, 30, 34) in
  let w_31 = wr(w_30, 31, 13) in
  let w_32 = wr(w_31, 32, 10) in
  let res = validate_buf(w_32, 33) in
  let ec = rd(res, 1025) in
  record_test(res, 12, ec == 0 ? 1 : 0);

fn test_13(s:ints) -> ints =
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
  let w_35 = wr(w_34, 35, 112) in
  let w_36 = wr(w_35, 36, 97) in
  let w_37 = wr(w_36, 37, 99) in
  let w_38 = wr(w_37, 38, 107) in
  let w_39 = wr(w_38, 39, 32) in
  let w_40 = wr(w_39, 40, 123) in
  let w_41 = wr(w_40, 41, 10) in
  let w_42 = wr(w_41, 42, 32) in
  let w_43 = wr(w_42, 43, 32) in
  let w_44 = wr(w_43, 44, 35) in
  let w_45 = wr(w_44, 45, 32) in
  let w_46 = wr(w_45, 46, 105) in
  let w_47 = wr(w_46, 47, 110) in
  let w_48 = wr(w_47, 48, 110) in
  let w_49 = wr(w_48, 49, 101) in
  let w_50 = wr(w_49, 50, 114) in
  let w_51 = wr(w_50, 51, 10) in
  let w_52 = wr(w_51, 52, 32) in
  let w_53 = wr(w_52, 53, 32) in
  let w_54 = wr(w_53, 54, 120) in
  let w_55 = wr(w_54, 55, 32) in
  let w_56 = wr(w_55, 56, 61) in
  let w_57 = wr(w_56, 57, 32) in
  let w_58 = wr(w_57, 58, 34) in
  let w_59 = wr(w_58, 59, 47) in
  let w_60 = wr(w_59, 60, 47) in
  let w_61 = wr(w_60, 61, 32) in
  let w_62 = wr(w_61, 62, 108) in
  let w_63 = wr(w_62, 63, 105) in
  let w_64 = wr(w_63, 64, 116) in
  let w_65 = wr(w_64, 65, 101) in
  let w_66 = wr(w_65, 66, 114) in
  let w_67 = wr(w_66, 67, 97) in
  let w_68 = wr(w_67, 68, 108) in
  let w_69 = wr(w_68, 69, 34) in
  let w_70 = wr(w_69, 70, 10) in
  let w_71 = wr(w_70, 71, 125) in
  let w_72 = wr(w_71, 72, 10) in
  let res = validate_buf(w_72, 73) in
  let ec = rd(res, 1025) in
  record_test(res, 13, ec == 0 ? 1 : 0);

fn test_14(s:ints) -> ints =
  let w_0 = wr(s, 0, 97) in
  let w_1 = wr(w_0, 1, 112) in
  let w_2 = wr(w_1, 2, 112) in
  let w_3 = wr(w_2, 3, 32) in
  let w_4 = wr(w_3, 4, 123) in
  let w_5 = wr(w_4, 5, 10) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 109) in
  let w_9 = wr(w_8, 9, 101) in
  let w_10 = wr(w_9, 10, 116) in
  let w_11 = wr(w_10, 11, 97) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 61) in
  let w_14 = wr(w_13, 14, 32) in
  let w_15 = wr(w_14, 15, 123) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 107) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 61) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 34) in
  let w_22 = wr(w_21, 22, 123) in
  let w_23 = wr(w_22, 23, 98) in
  let w_24 = wr(w_23, 24, 114) in
  let w_25 = wr(w_24, 25, 97) in
  let w_26 = wr(w_25, 26, 99) in
  let w_27 = wr(w_26, 27, 101) in
  let w_28 = wr(w_27, 28, 115) in
  let w_29 = wr(w_28, 29, 125) in
  let w_30 = wr(w_29, 30, 34) in
  let w_31 = wr(w_30, 31, 32) in
  let w_32 = wr(w_31, 32, 125) in
  let w_33 = wr(w_32, 33, 10) in
  let w_34 = wr(w_33, 34, 125) in
  let w_35 = wr(w_34, 35, 10) in
  let res = validate_buf(w_35, 36) in
  let ec = rd(res, 1025) in
  record_test(res, 14, ec == 0 ? 1 : 0);

fn test_15(s:ints) -> ints =
  let w_0 = wr(s, 0, 100) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 115) in
  let w_3 = wr(w_2, 3, 99) in
  let w_4 = wr(w_3, 4, 114) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 112) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 105) in
  let w_9 = wr(w_8, 9, 111) in
  let w_10 = wr(w_9, 10, 110) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 61) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 115) in
  let w_16 = wr(w_15, 16, 97) in
  let w_17 = wr(w_16, 17, 121) in
  let w_18 = wr(w_17, 18, 32) in
  let w_19 = wr(w_18, 19, 92) in
  let w_20 = wr(w_19, 20, 34) in
  let w_21 = wr(w_20, 21, 104) in
  let w_22 = wr(w_21, 22, 105) in
  let w_23 = wr(w_22, 23, 92) in
  let w_24 = wr(w_23, 24, 34) in
  let w_25 = wr(w_24, 25, 34) in
  let w_26 = wr(w_25, 26, 10) in
  let res = validate_buf(w_26, 27) in
  let ec = rd(res, 1025) in
  record_test(res, 15, ec == 0 ? 1 : 0);

fn test_16(s:ints) -> ints =
  let res = validate_buf(s, 0) in
  let ec = rd(res, 1025) in
  record_test(res, 16, ec == 0 ? 1 : 0);

fn test_17(s:ints) -> ints =
  let w_0 = wr(s, 0, 35) in
  let w_1 = wr(w_0, 1, 32) in
  let w_2 = wr(w_1, 2, 111) in
  let w_3 = wr(w_2, 3, 110) in
  let w_4 = wr(w_3, 4, 108) in
  let w_5 = wr(w_4, 5, 121) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 99) in
  let w_8 = wr(w_7, 8, 111) in
  let w_9 = wr(w_8, 9, 109) in
  let w_10 = wr(w_9, 10, 109) in
  let w_11 = wr(w_10, 11, 101) in
  let w_12 = wr(w_11, 12, 110) in
  let w_13 = wr(w_12, 13, 116) in
  let w_14 = wr(w_13, 14, 115) in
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
  record_test(res, 17, ec == 0 ? 1 : 0);

fn test_18(s:ints) -> ints =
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
  let w_14 = wr(w_13, 14, 46) in
  let w_15 = wr(w_14, 15, 48) in
  let w_16 = wr(w_15, 16, 34) in
  let res = validate_buf(w_16, 17) in
  let ec = rd(res, 1025) in
  record_test(res, 18, ec == 0 ? 1 : 0);

fn test_19(s:ints) -> ints =
  let w_0 = wr(s, 0, 110) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 109) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 61) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 115) in
  let w_13 = wr(w_12, 13, 112) in
  let w_14 = wr(w_13, 14, 97) in
  let w_15 = wr(w_14, 15, 99) in
  let w_16 = wr(w_15, 16, 101) in
  let w_17 = wr(w_16, 17, 100) in
  let w_18 = wr(w_17, 18, 34) in
  let w_19 = wr(w_18, 19, 10) in
  let res = validate_buf(w_19, 20) in
  let ec = rd(res, 1025) in
  record_test(res, 19, ec == 0 ? 1 : 0);

fn test_20(s:ints) -> ints =
  let w_0 = wr(s, 0, 9) in
  let w_1 = wr(w_0, 1, 112) in
  let w_2 = wr(w_1, 2, 97) in
  let w_3 = wr(w_2, 3, 99) in
  let w_4 = wr(w_3, 4, 107) in
  let w_5 = wr(w_4, 5, 9) in
  let w_6 = wr(w_5, 6, 123) in
  let w_7 = wr(w_6, 7, 9) in
  let w_8 = wr(w_7, 8, 10) in
  let w_9 = wr(w_8, 9, 9) in
  let w_10 = wr(w_9, 10, 9) in
  let w_11 = wr(w_10, 11, 110) in
  let w_12 = wr(w_11, 12, 97) in
  let w_13 = wr(w_12, 13, 109) in
  let w_14 = wr(w_13, 14, 101) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 61) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 34) in
  let w_19 = wr(w_18, 19, 116) in
  let w_20 = wr(w_19, 20, 97) in
  let w_21 = wr(w_20, 21, 98) in
  let w_22 = wr(w_21, 22, 34) in
  let w_23 = wr(w_22, 23, 10) in
  let w_24 = wr(w_23, 24, 9) in
  let w_25 = wr(w_24, 25, 125) in
  let w_26 = wr(w_25, 26, 10) in
  let res = validate_buf(w_26, 27) in
  let ec = rd(res, 1025) in
  record_test(res, 20, ec == 0 ? 1 : 0);

fn test_21(s:ints) -> ints =
  let w_0 = wr(s, 0, 114) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 103) in
  let w_3 = wr(w_2, 3, 105) in
  let w_4 = wr(w_3, 4, 115) in
  let w_5 = wr(w_4, 5, 116) in
  let w_6 = wr(w_5, 6, 114) in
  let w_7 = wr(w_6, 7, 121) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 123) in
  let w_10 = wr(w_9, 10, 10) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 110) in
  let w_14 = wr(w_13, 14, 101) in
  let w_15 = wr(w_14, 15, 115) in
  let w_16 = wr(w_15, 16, 116) in
  let w_17 = wr(w_16, 17, 101) in
  let w_18 = wr(w_17, 18, 100) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 61) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 123) in
  let w_23 = wr(w_22, 23, 10) in
  let w_24 = wr(w_23, 24, 32) in
  let w_25 = wr(w_24, 25, 32) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 32) in
  let w_28 = wr(w_27, 28, 97) in
  let w_29 = wr(w_28, 29, 32) in
  let w_30 = wr(w_29, 30, 61) in
  let w_31 = wr(w_30, 31, 32) in
  let w_32 = wr(w_31, 32, 49) in
  let w_33 = wr(w_32, 33, 10) in
  let w_34 = wr(w_33, 34, 32) in
  let w_35 = wr(w_34, 35, 32) in
  let w_36 = wr(w_35, 36, 125) in
  let w_37 = wr(w_36, 37, 10) in
  let w_38 = wr(w_37, 38, 125) in
  let w_39 = wr(w_38, 39, 10) in
  let res = validate_buf(w_39, 40) in
  let ec = rd(res, 1025) in
  record_test(res, 21, ec == 0 ? 1 : 0);

fn test_22(s:ints) -> ints =
  let w_0 = wr(s, 0, 118) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 114) in
  let w_3 = wr(w_2, 3, 105) in
  let w_4 = wr(w_3, 4, 97) in
  let w_5 = wr(w_4, 5, 98) in
  let w_6 = wr(w_5, 6, 108) in
  let w_7 = wr(w_6, 7, 101) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 120) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 123) in
  let w_14 = wr(w_13, 14, 10) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 32) in
  let w_17 = wr(w_16, 17, 100) in
  let w_18 = wr(w_17, 18, 101) in
  let w_19 = wr(w_18, 19, 102) in
  let w_20 = wr(w_19, 20, 97) in
  let w_21 = wr(w_20, 21, 117) in
  let w_22 = wr(w_21, 22, 108) in
  let w_23 = wr(w_22, 23, 116) in
  let w_24 = wr(w_23, 24, 32) in
  let w_25 = wr(w_24, 25, 61) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 34) in
  let w_28 = wr(w_27, 28, 97) in
  let w_29 = wr(w_28, 29, 32) in
  let w_30 = wr(w_29, 30, 92) in
  let w_31 = wr(w_30, 31, 34) in
  let w_32 = wr(w_31, 32, 98) in
  let w_33 = wr(w_32, 33, 92) in
  let w_34 = wr(w_33, 34, 34) in
  let w_35 = wr(w_34, 35, 32) in
  let w_36 = wr(w_35, 36, 123) in
  let w_37 = wr(w_36, 37, 125) in
  let w_38 = wr(w_37, 38, 34) in
  let w_39 = wr(w_38, 39, 10) in
  let w_40 = wr(w_39, 40, 125) in
  let w_41 = wr(w_40, 41, 10) in
  let res = validate_buf(w_41, 42) in
  let ec = rd(res, 1025) in
  record_test(res, 22, ec == 0 ? 1 : 0);

fn test_23(s:ints) -> ints =
  let w_0 = wr(s, 0, 105) in
  let w_1 = wr(w_0, 1, 110) in
  let w_2 = wr(w_1, 2, 116) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 103) in
  let w_5 = wr(w_4, 5, 114) in
  let w_6 = wr(w_5, 6, 97) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 105) in
  let w_9 = wr(w_8, 9, 111) in
  let w_10 = wr(w_9, 10, 110) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 123) in
  let w_13 = wr(w_12, 13, 10) in
  let w_14 = wr(w_13, 14, 32) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 102) in
  let w_17 = wr(w_16, 17, 108) in
  let w_18 = wr(w_17, 18, 97) in
  let w_19 = wr(w_18, 19, 103) in
  let w_20 = wr(w_19, 20, 115) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 61) in
  let w_23 = wr(w_22, 23, 32) in
  let w_24 = wr(w_23, 24, 91) in
  let w_25 = wr(w_24, 25, 34) in
  let w_26 = wr(w_25, 26, 97) in
  let w_27 = wr(w_26, 27, 34) in
  let w_28 = wr(w_27, 28, 44) in
  let w_29 = wr(w_28, 29, 32) in
  let w_30 = wr(w_29, 30, 34) in
  let w_31 = wr(w_30, 31, 98) in
  let w_32 = wr(w_31, 32, 34) in
  let w_33 = wr(w_32, 33, 93) in
  let w_34 = wr(w_33, 34, 10) in
  let w_35 = wr(w_34, 35, 125) in
  let w_36 = wr(w_35, 36, 10) in
  let res = validate_buf(w_36, 37) in
  let ec = rd(res, 1025) in
  record_test(res, 23, ec == 0 ? 1 : 0);

fn test_24(s:ints) -> ints =
  let w_0 = wr(s, 0, 97) in
  let w_1 = wr(w_0, 1, 112) in
  let w_2 = wr(w_1, 2, 112) in
  let w_3 = wr(w_2, 3, 32) in
  let w_4 = wr(w_3, 4, 123) in
  let w_5 = wr(w_4, 5, 125) in
  let w_6 = wr(w_5, 6, 10) in
  let w_7 = wr(w_6, 7, 97) in
  let w_8 = wr(w_7, 8, 112) in
  let w_9 = wr(w_8, 9, 112) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 123) in
  let w_12 = wr(w_11, 12, 125) in
  let w_13 = wr(w_12, 13, 10) in
  let res = validate_buf(w_13, 14) in
  let ec = rd(res, 1025) in
  record_test(res, 24, ec != 0 ? 1 : 0);

fn test_25(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 99) in
  let w_3 = wr(w_2, 3, 107) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 123) in
  let w_6 = wr(w_5, 6, 125) in
  let w_7 = wr(w_6, 7, 10) in
  let w_8 = wr(w_7, 8, 112) in
  let w_9 = wr(w_8, 9, 97) in
  let w_10 = wr(w_9, 10, 99) in
  let w_11 = wr(w_10, 11, 107) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 123) in
  let w_14 = wr(w_13, 14, 125) in
  let w_15 = wr(w_14, 15, 10) in
  let res = validate_buf(w_15, 16) in
  let ec = rd(res, 1025) in
  record_test(res, 25, ec != 0 ? 1 : 0);

fn test_26(s:ints) -> ints =
  let w_0 = wr(s, 0, 105) in
  let w_1 = wr(w_0, 1, 110) in
  let w_2 = wr(w_1, 2, 116) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 103) in
  let w_5 = wr(w_4, 5, 114) in
  let w_6 = wr(w_5, 6, 97) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 105) in
  let w_9 = wr(w_8, 9, 111) in
  let w_10 = wr(w_9, 10, 110) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 123) in
  let w_13 = wr(w_12, 13, 125) in
  let w_14 = wr(w_13, 14, 10) in
  let w_15 = wr(w_14, 15, 105) in
  let w_16 = wr(w_15, 16, 110) in
  let w_17 = wr(w_16, 17, 116) in
  let w_18 = wr(w_17, 18, 101) in
  let w_19 = wr(w_18, 19, 103) in
  let w_20 = wr(w_19, 20, 114) in
  let w_21 = wr(w_20, 21, 97) in
  let w_22 = wr(w_21, 22, 116) in
  let w_23 = wr(w_22, 23, 105) in
  let w_24 = wr(w_23, 24, 111) in
  let w_25 = wr(w_24, 25, 110) in
  let w_26 = wr(w_25, 26, 32) in
  let w_27 = wr(w_26, 27, 123) in
  let w_28 = wr(w_27, 28, 125) in
  let w_29 = wr(w_28, 29, 10) in
  let res = validate_buf(w_29, 30) in
  let ec = rd(res, 1025) in
  record_test(res, 26, ec != 0 ? 1 : 0);

fn test_27(s:ints) -> ints =
  let w_0 = wr(s, 0, 114) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 103) in
  let w_3 = wr(w_2, 3, 105) in
  let w_4 = wr(w_3, 4, 115) in
  let w_5 = wr(w_4, 5, 116) in
  let w_6 = wr(w_5, 6, 114) in
  let w_7 = wr(w_6, 7, 121) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 123) in
  let w_10 = wr(w_9, 10, 125) in
  let w_11 = wr(w_10, 11, 10) in
  let w_12 = wr(w_11, 12, 114) in
  let w_13 = wr(w_12, 13, 101) in
  let w_14 = wr(w_13, 14, 103) in
  let w_15 = wr(w_14, 15, 105) in
  let w_16 = wr(w_15, 16, 115) in
  let w_17 = wr(w_16, 17, 116) in
  let w_18 = wr(w_17, 18, 114) in
  let w_19 = wr(w_18, 19, 121) in
  let w_20 = wr(w_19, 20, 32) in
  let w_21 = wr(w_20, 21, 123) in
  let w_22 = wr(w_21, 22, 125) in
  let w_23 = wr(w_22, 23, 10) in
  let res = validate_buf(w_23, 24) in
  let ec = rd(res, 1025) in
  record_test(res, 27, ec != 0 ? 1 : 0);

fn test_28(s:ints) -> ints =
  let w_0 = wr(s, 0, 110) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 109) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 61) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 34) in
  let w_8 = wr(w_7, 8, 97) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 10) in
  let w_11 = wr(w_10, 11, 110) in
  let w_12 = wr(w_11, 12, 97) in
  let w_13 = wr(w_12, 13, 109) in
  let w_14 = wr(w_13, 14, 101) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 61) in
  let w_17 = wr(w_16, 17, 32) in
  let w_18 = wr(w_17, 18, 34) in
  let w_19 = wr(w_18, 19, 98) in
  let w_20 = wr(w_19, 20, 34) in
  let w_21 = wr(w_20, 21, 10) in
  let res = validate_buf(w_21, 22) in
  let ec = rd(res, 1025) in
  record_test(res, 28, ec != 0 ? 1 : 0);

fn test_29(s:ints) -> ints =
  let w_0 = wr(s, 0, 100) in
  let w_1 = wr(w_0, 1, 101) in
  let w_2 = wr(w_1, 2, 115) in
  let w_3 = wr(w_2, 3, 99) in
  let w_4 = wr(w_3, 4, 114) in
  let w_5 = wr(w_4, 5, 105) in
  let w_6 = wr(w_5, 6, 112) in
  let w_7 = wr(w_6, 7, 116) in
  let w_8 = wr(w_7, 8, 105) in
  let w_9 = wr(w_8, 9, 111) in
  let w_10 = wr(w_9, 10, 110) in
  let w_11 = wr(w_10, 11, 32) in
  let w_12 = wr(w_11, 12, 61) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 34) in
  let w_15 = wr(w_14, 15, 97) in
  let w_16 = wr(w_15, 16, 34) in
  let w_17 = wr(w_16, 17, 10) in
  let w_18 = wr(w_17, 18, 100) in
  let w_19 = wr(w_18, 19, 101) in
  let w_20 = wr(w_19, 20, 115) in
  let w_21 = wr(w_20, 21, 99) in
  let w_22 = wr(w_21, 22, 114) in
  let w_23 = wr(w_22, 23, 105) in
  let w_24 = wr(w_23, 24, 112) in
  let w_25 = wr(w_24, 25, 116) in
  let w_26 = wr(w_25, 26, 105) in
  let w_27 = wr(w_26, 27, 111) in
  let w_28 = wr(w_27, 28, 110) in
  let w_29 = wr(w_28, 29, 32) in
  let w_30 = wr(w_29, 30, 61) in
  let w_31 = wr(w_30, 31, 32) in
  let w_32 = wr(w_31, 32, 34) in
  let w_33 = wr(w_32, 33, 98) in
  let w_34 = wr(w_33, 34, 34) in
  let w_35 = wr(w_34, 35, 10) in
  let res = validate_buf(w_35, 36) in
  let ec = rd(res, 1025) in
  record_test(res, 29, ec != 0 ? 1 : 0);

fn test_30(s:ints) -> ints =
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
  record_test(res, 30, ec != 0 ? 1 : 0);

fn test_31(s:ints) -> ints =
  let w_0 = wr(s, 0, 117) in
  let w_1 = wr(w_0, 1, 114) in
  let w_2 = wr(w_1, 2, 108) in
  let w_3 = wr(w_2, 3, 32) in
  let w_4 = wr(w_3, 4, 61) in
  let w_5 = wr(w_4, 5, 32) in
  let w_6 = wr(w_5, 6, 34) in
  let w_7 = wr(w_6, 7, 97) in
  let w_8 = wr(w_7, 8, 34) in
  let w_9 = wr(w_8, 9, 10) in
  let w_10 = wr(w_9, 10, 117) in
  let w_11 = wr(w_10, 11, 114) in
  let w_12 = wr(w_11, 12, 108) in
  let w_13 = wr(w_12, 13, 32) in
  let w_14 = wr(w_13, 14, 61) in
  let w_15 = wr(w_14, 15, 32) in
  let w_16 = wr(w_15, 16, 34) in
  let w_17 = wr(w_16, 17, 98) in
  let w_18 = wr(w_17, 18, 34) in
  let w_19 = wr(w_18, 19, 10) in
  let res = validate_buf(w_19, 20) in
  let ec = rd(res, 1025) in
  record_test(res, 31, ec != 0 ? 1 : 0);

fn test_32(s:ints) -> ints =
  let w_0 = wr(s, 0, 97) in
  let w_1 = wr(w_0, 1, 117) in
  let w_2 = wr(w_1, 2, 116) in
  let w_3 = wr(w_2, 3, 104) in
  let w_4 = wr(w_3, 4, 111) in
  let w_5 = wr(w_4, 5, 114) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 61) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 34) in
  let w_10 = wr(w_9, 10, 97) in
  let w_11 = wr(w_10, 11, 34) in
  let w_12 = wr(w_11, 12, 10) in
  let w_13 = wr(w_12, 13, 97) in
  let w_14 = wr(w_13, 14, 117) in
  let w_15 = wr(w_14, 15, 116) in
  let w_16 = wr(w_15, 16, 104) in
  let w_17 = wr(w_16, 17, 111) in
  let w_18 = wr(w_17, 18, 114) in
  let w_19 = wr(w_18, 19, 32) in
  let w_20 = wr(w_19, 20, 61) in
  let w_21 = wr(w_20, 21, 32) in
  let w_22 = wr(w_21, 22, 34) in
  let w_23 = wr(w_22, 23, 98) in
  let w_24 = wr(w_23, 24, 34) in
  let w_25 = wr(w_24, 25, 10) in
  let res = validate_buf(w_25, 26) in
  let ec = rd(res, 1025) in
  record_test(res, 32, ec != 0 ? 1 : 0);

fn test_33(s:ints) -> ints =
  let w_0 = wr(s, 0, 97) in
  let w_1 = wr(w_0, 1, 112) in
  let w_2 = wr(w_1, 2, 112) in
  let w_3 = wr(w_2, 3, 32) in
  let w_4 = wr(w_3, 4, 34) in
  let w_5 = wr(w_4, 5, 108) in
  let w_6 = wr(w_5, 6, 98) in
  let w_7 = wr(w_6, 7, 108) in
  let w_8 = wr(w_7, 8, 34) in
  let w_9 = wr(w_8, 9, 32) in
  let w_10 = wr(w_9, 10, 123) in
  let w_11 = wr(w_10, 11, 125) in
  let w_12 = wr(w_11, 12, 10) in
  let res = validate_buf(w_12, 13) in
  let ec = rd(res, 1025) in
  record_test(res, 33, ec != 0 ? 1 : 0);

fn test_34(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 99) in
  let w_3 = wr(w_2, 3, 107) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 61) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 49) in
  let w_8 = wr(w_7, 8, 10) in
  let res = validate_buf(w_8, 9) in
  let ec = rd(res, 1025) in
  record_test(res, 34, ec != 0 ? 1 : 0);

fn test_35(s:ints) -> ints =
  let w_0 = wr(s, 0, 110) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 109) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 123) in
  let w_6 = wr(w_5, 6, 125) in
  let w_7 = wr(w_6, 7, 10) in
  let res = validate_buf(w_7, 8) in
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
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 99) in
  let w_3 = wr(w_2, 3, 107) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 123) in
  let w_6 = wr(w_5, 6, 10) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 120) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 61) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 49) in
  let w_14 = wr(w_13, 14, 10) in
  let res = validate_buf(w_14, 15) in
  let ec = rd(res, 1025) in
  record_test(res, 38, ec != 0 ? 1 : 0);

fn test_39(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 99) in
  let w_3 = wr(w_2, 3, 107) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 123) in
  let w_6 = wr(w_5, 6, 10) in
  let w_7 = wr(w_6, 7, 32) in
  let w_8 = wr(w_7, 8, 32) in
  let w_9 = wr(w_8, 9, 120) in
  let w_10 = wr(w_9, 10, 32) in
  let w_11 = wr(w_10, 11, 61) in
  let w_12 = wr(w_11, 12, 32) in
  let w_13 = wr(w_12, 13, 34) in
  let w_14 = wr(w_13, 14, 117) in
  let w_15 = wr(w_14, 15, 110) in
  let w_16 = wr(w_15, 16, 99) in
  let w_17 = wr(w_16, 17, 108) in
  let w_18 = wr(w_17, 18, 111) in
  let w_19 = wr(w_18, 19, 115) in
  let w_20 = wr(w_19, 20, 101) in
  let w_21 = wr(w_20, 21, 100) in
  let w_22 = wr(w_21, 22, 10) in
  let w_23 = wr(w_22, 23, 125) in
  let w_24 = wr(w_23, 24, 10) in
  let res = validate_buf(w_24, 25) in
  let ec = rd(res, 1025) in
  record_test(res, 39, ec != 0 ? 1 : 0);

fn test_40(s:ints) -> ints =
  let w_0 = wr(s, 0, 112) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 99) in
  let w_3 = wr(w_2, 3, 107) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 123) in
  let w_6 = wr(w_5, 6, 13) in
  let w_7 = wr(w_6, 7, 125) in
  let w_8 = wr(w_7, 8, 10) in
  let res = validate_buf(w_8, 9) in
  let ec = rd(res, 1025) in
  record_test(res, 40, ec != 0 ? 1 : 0);

fn test_41(s:ints) -> ints =
  let w_0 = wr(s, 0, 110) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 109) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 61) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 0) in
  let w_8 = wr(w_7, 8, 34) in
  let w_9 = wr(w_8, 9, 97) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 10) in
  let res = validate_buf(w_11, 12) in
  let ec = rd(res, 1025) in
  record_test(res, 41, ec != 0 ? 1 : 0);

fn test_42(s:ints) -> ints =
  let w_0 = wr(s, 0, 110) in
  let w_1 = wr(w_0, 1, 97) in
  let w_2 = wr(w_1, 2, 109) in
  let w_3 = wr(w_2, 3, 101) in
  let w_4 = wr(w_3, 4, 32) in
  let w_5 = wr(w_4, 5, 61) in
  let w_6 = wr(w_5, 6, 32) in
  let w_7 = wr(w_6, 7, 127) in
  let w_8 = wr(w_7, 8, 34) in
  let w_9 = wr(w_8, 9, 97) in
  let w_10 = wr(w_9, 10, 34) in
  let w_11 = wr(w_10, 11, 10) in
  let res = validate_buf(w_11, 12) in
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
  let h7 = wr(h6, 7943, 1313884977) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  wr(r3, 7936, passed == 44 ? 1 : 0);
