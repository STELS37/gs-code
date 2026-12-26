// Standalone pure-GS zero-libc HashiCorp Nomad Sentinel policy .hcl config validator
// Subsystem: selfhost-pure-gs/integrations/nomad-sentinel-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;


fn match_item(s:ints, ks:int, kl:int) -> int =
  (kl == 4 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 116 && rd(s, ks + 3) == 97) ? 0 :
  (kl == 9 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 109 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 114 && rd(s, ks + 8) == 121) ? 1 :
  (kl == 8 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 110 && rd(s, ks + 3) == 116 && rd(s, ks + 4) == 105 && rd(s, ks + 5) == 110 && rd(s, ks + 6) == 101 && rd(s, ks + 7) == 108) ? 2 :
  (kl == 6 && rd(s, ks + 0) == 112 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 105 && rd(s, ks + 4) == 99 && rd(s, ks + 5) == 121) ? 3 :
  (kl == 6 && rd(s, ks + 0) == 105 && rd(s, ks + 1) == 109 && rd(s, ks + 2) == 112 && rd(s, ks + 3) == 111 && rd(s, ks + 4) == 114 && rd(s, ks + 5) == 116) ? 4 :
  (kl == 5 && rd(s, ks + 0) == 112 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 114 && rd(s, ks + 3) == 97 && rd(s, ks + 4) == 109) ? 5 :
  (kl == 8 && rd(s, ks + 0) == 111 && rd(s, ks + 1) == 118 && rd(s, ks + 2) == 101 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 114 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 100 && rd(s, ks + 7) == 101) ? 6 :
  (kl == 4 && rd(s, ks + 0) == 110 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 109 && rd(s, ks + 3) == 101) ? 7 :
  (kl == 11 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 99 && rd(s, ks + 4) == 114 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 112 && rd(s, ks + 7) == 116 && rd(s, ks + 8) == 105 && rd(s, ks + 9) == 111 && rd(s, ks + 10) == 110) ? 8 :
  (kl == 5 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 99 && rd(s, ks + 2) == 111 && rd(s, ks + 3) == 112 && rd(s, ks + 4) == 101) ? 9 :
  (kl == 17 && rd(s, ks + 0) == 101 && rd(s, ks + 1) == 110 && rd(s, ks + 2) == 102 && rd(s, ks + 3) == 111 && rd(s, ks + 4) == 114 && rd(s, ks + 5) == 99 && rd(s, ks + 6) == 101 && rd(s, ks + 7) == 109 && rd(s, ks + 8) == 101 && rd(s, ks + 9) == 110 && rd(s, ks + 10) == 116 && rd(s, ks + 11) == 95 && rd(s, ks + 12) == 108 && rd(s, ks + 13) == 101 && rd(s, ks + 14) == 118 && rd(s, ks + 15) == 101 && rd(s, ks + 16) == 108) ? 10 :
  (kl == 6 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 117 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 99 && rd(s, ks + 5) == 101) ? 11 :
  (kl == 12 && rd(s, ks + 0) == 101 && rd(s, ks + 1) == 110 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 98 && rd(s, ks + 4) == 108 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 100 && rd(s, ks + 8) == 101 && rd(s, ks + 9) == 98 && rd(s, ks + 10) == 117 && rd(s, ks + 11) == 103) ? 12 :
  -1;

fn item_kind(iid:int) -> int =
  (iid == 0) ? 1 :
  (iid == 1) ? 1 :
  (iid == 2) ? 1 :
  (iid == 3) ? 5 :
  (iid == 4) ? 5 :
  (iid == 5) ? 5 :
  (iid == 6) ? 5 :
  (iid == 7) ? 3 :
  (iid == 8) ? 3 :
  (iid == 9) ? 3 :
  (iid == 10) ? 3 :
  (iid == 11) ? 3 :
  (iid == 12) ? 3 :
  0;

fn item_slot(iid:int) -> int =
  (iid == 0) ? 0 :
  (iid == 1) ? 1 :
  (iid == 2) ? 2 :
  (iid == 3) ? -1 :
  (iid == 4) ? -1 :
  (iid == 5) ? -1 :
  (iid == 6) ? -1 :
  (iid == 7) ? 3 :
  (iid == 8) ? 4 :
  (iid == 9) ? 5 :
  (iid == 10) ? 6 :
  (iid == 11) ? 7 :
  (iid == 12) ? 8 :
  -1;

fn set_err(s:ints, code:int) -> ints = wr(s, 1025, code);

fn start_comment(s:ints, ret:int) -> ints =
  let s1 = wr(s, 1034, ret) in
  wr(s1, 1024, 6);

fn start_slash(s:ints, ret:int) -> ints =
  let s1 = wr(s, 1034, ret) in
  wr(s1, 1024, 9);

fn start_str(s:ints, ret:int) -> ints =
  let s1 = wr(s, 1033, ret) in
  wr(s1, 1024, 7);

fn flush_pending_slot(s:ints) -> ints =
  let pslot = rd(s, 1035) in
  let s1 = wr(s, 1040 + pslot, 1) in
  wr(s1, 1035, 15);

fn open_block(s:ints) -> ints =
  let d = rd(s, 1026) in
  let s1 = flush_pending_slot(s) in
  let s2 = wr(s1, 1026, d + 1) in
  wr(s2, 1024, 5);

fn open_assign(s:ints) -> ints =
  let s1 = flush_pending_slot(s) in
  let s2 = wr(s1, 1032, 0) in
  wr(s2, 1024, 3);

fn start_ident(s:ints, i:int) -> ints =
  let s1 = wr(s, 1028, i) in
  wr(s1, 1024, 1);

fn step_s0(s:ints, b:int, i:int) -> ints =
  (is_ws(b) == 1 || b == 10) ? s :
  b == 35 ? start_comment(s, 0) :
  b == 47 ? start_slash(s, 0) :
  is_id(b) == 1 ? start_ident(s, i) :
  set_err(s, 1);

fn step_s2(s:ints, b:int) -> ints =
  let k = rd(s, 1030) in
  is_ws(b) == 1 ? s :
  b == 61 ? (k == 3 ? open_assign(s) : set_err(s, 20)) :
  b == 34 ? (k == 5 ? start_str(s, 2) : set_err(s, 23)) :
  b == 123 ? ((k == 1 || k == 5) ? open_block(s) : set_err(s, 21)) :
  set_err(s, 22);

fn step_s1_ok(s:ints, b:int, kind:int, slot:int) -> ints =
  let tslot = slot >= 0 ? slot : 15 in
  let s1 = wr(s, 1035, tslot) in
  let s2 = wr(s1, 1030, kind) in
  let s3 = wr(s2, 1024, 2) in
  step_s2(s3, b);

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
  step_s1_ok(s, b, kind, slot);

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

fn close_block_ok(s:ints, nd:int) -> ints =
  let ns = nd == 0 ? 0 : 5 in
  let s1 = wr(s, 1026, nd) in
  wr(s1, 1024, ns);

fn close_block_brace(s:ints) -> ints =
  let d = rd(s, 1026) in
  let nd = d - 1 in
  d <= 0 ? set_err(s, 40) : close_block_ok(s, nd);

fn open_inner_brace(s:ints) -> ints =
  let d = rd(s, 1026) in
  wr(s, 1026, d + 1);

fn step_s5(s:ints, b:int) -> ints =
  b == 123 ? open_inner_brace(s) :
  b == 125 ? close_block_brace(s) :
  b == 35 ? start_comment(s, 5) :
  b == 47 ? start_slash(s, 5) :
  b == 34 ? start_str(s, 5) : s;

fn step_s6(s:ints, b:int) -> ints =
  let ret = rd(s, 1034) in
  b == 10 ? wr(s, 1024, ret) : s;

fn step_s7(s:ints, b:int) -> ints =
  let ret = rd(s, 1033) in
  b == 92 ? wr(s, 1024, 8) :
  b == 34 ? wr(s, 1024, ret) :
  b == 10 ? set_err(s, 50) : s;

fn step_s8(s:ints, b:int) -> ints =
  wr(s, 1024, 7);

fn step_s9(s:ints, b:int) -> ints =
  b == 47 ? wr(s, 1024, 6) : set_err(s, 60);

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
  st == 9 ? step_s9(s, b) :
  set_err(s, 99);

fn step_cr_check(s:ints, b:int, i:int, pcr:int) -> ints =
  (pcr == 1 && b != 10) ? set_err(s, 70) :
  b == 13 ? wr(s, 1031, 1) :
  let s1 = wr(s, 1031, 0) in
  step_dispatch(s1, b, i);

fn step_byte(s:ints, i:int, ctx:int) -> ints =
  let err = rd(s, 1025) in
  let b = rd(s, i) in
  let pcr = rd(s, 1031) in
  err != 0 ? s :
  is_ctrl(b) == 1 ? set_err(s, 71) :
  step_cr_check(s, b, i, pcr);

fn init_state(s:ints) -> ints =
  let s0 = wr(s, 1024, 0) in
  let s1 = wr(s0, 1025, 0) in
  let s2 = wr(s1, 1026, 0) in
  let s3 = wr(s2, 1028, 0) in
  let s4 = wr(s3, 1030, 0) in
  let s5 = wr(s4, 1031, 0) in
  let s6 = wr(s5, 1032, 0) in
  let s7 = wr(s6, 1033, 0) in
  let s8 = wr(s7, 1034, 0) in
  let s9 = wr(s8, 1035, 15) in
  let s10 = wr(s9, 1040, 0) in
  let s11 = wr(s10, 1041, 0) in
  let s12 = wr(s11, 1042, 0) in
  let s13 = wr(s12, 1043, 0) in
  let s14 = wr(s13, 1044, 0) in
  let s15 = wr(s14, 1045, 0) in
  let s16 = wr(s15, 1046, 0) in
  let s17 = wr(s16, 1047, 0) in
  let s18 = wr(s17, 1048, 0) in
  let s19 = wr(s18, 1049, 0) in
  let s20 = wr(s19, 1050, 0) in
  let s21 = wr(s20, 1051, 0) in
  wr(s21, 1055, 0);

fn eof_check(s:ints) -> int =
  let err = rd(s, 1025) in
  let st = rd(s, 1024) in
  let d = rd(s, 1026) in
  let pcr = rd(s, 1031) in
  let hval = rd(s, 1032) in
  err != 0 ? 0 :
  pcr != 0 ? 0 :
  d != 0 ? 0 :
  (st == 1 || st == 2 || st == 7 || st == 8 || st == 9) ? 0 :
  (st == 3 && hval == 0) ? 0 :
  1;

fn validate_buf(s:ints, n:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(step_byte, n, s0, 0) in
  let ok = eof_check(s1) in
  wr(s1, 1036, ok);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let p = rd(s, 7937) in
  let s1 = wr(s, 7944 + tid, ok) in
  wr(s1, 7937, p + ok);


fn test_0(s:ints) -> ints =
  let res = validate_buf(s, 0) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 0, ok);

fn test_1(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 110) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 109) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 61) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 103) in
  let w18 = wr(w17, 18, 108) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 98) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 108) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 10) in
  let w25 = wr(w24, 25, 125) in
  let w26 = wr(w25, 26, 10) in
  let res = validate_buf(w26, 27) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 1, ok);

fn test_2(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 109) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 121) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 123) in
  let w11 = wr(w10, 11, 10) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 98) in
  let w18 = wr(w17, 18, 108) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 100) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 98) in
  let w24 = wr(w23, 24, 117) in
  let w25 = wr(w24, 25, 103) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 61) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 102) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 115) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 10) in
  let w35 = wr(w34, 35, 125) in
  let w36 = wr(w35, 36, 10) in
  let res = validate_buf(w36, 37) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 2, ok);

fn test_3(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 123) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 99) in
  let w15 = wr(w14, 15, 111) in
  let w16 = wr(w15, 16, 112) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 61) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 117) in
  let w24 = wr(w23, 24, 98) in
  let w25 = wr(w24, 25, 109) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 45) in
  let w29 = wr(w28, 29, 106) in
  let w30 = wr(w29, 30, 111) in
  let w31 = wr(w30, 31, 98) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 125) in
  let w35 = wr(w34, 35, 10) in
  let res = validate_buf(w35, 36) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 3, ok);

fn test_4(s:ints) -> ints =
  let w0 = wr(s, 0, 110) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 109) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 114) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 105) in
  let w14 = wr(w13, 14, 99) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 45) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 109) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 103) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 10) in
  let res = validate_buf(w23, 24) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 4, ok);

fn test_5(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 99) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 112) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 69) in
  let w16 = wr(w15, 16, 110) in
  let w17 = wr(w16, 17, 102) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 99) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 97) in
  let w24 = wr(w23, 24, 112) in
  let w25 = wr(w24, 25, 112) in
  let w26 = wr(w25, 26, 114) in
  let w27 = wr(w26, 27, 111) in
  let w28 = wr(w27, 28, 118) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 100) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 114) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 103) in
  let w35 = wr(w34, 35, 105) in
  let w36 = wr(w35, 36, 115) in
  let w37 = wr(w36, 37, 116) in
  let w38 = wr(w37, 38, 114) in
  let w39 = wr(w38, 39, 105) in
  let w40 = wr(w39, 40, 101) in
  let w41 = wr(w40, 41, 115) in
  let w42 = wr(w41, 42, 34) in
  let w43 = wr(w42, 43, 10) in
  let res = validate_buf(w43, 44) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 5, ok);

fn test_6(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 99) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 61) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 34) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 117) in
  let w11 = wr(w10, 11, 98) in
  let w12 = wr(w11, 12, 109) in
  let w13 = wr(w12, 13, 105) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 45) in
  let w16 = wr(w15, 16, 106) in
  let w17 = wr(w16, 17, 111) in
  let w18 = wr(w17, 18, 98) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 10) in
  let res = validate_buf(w20, 21) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 6, ok);

fn test_7(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 102) in
  let w3 = wr(w2, 3, 111) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 109) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 110) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 108) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 118) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 108) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 104) in
  let w22 = wr(w21, 22, 97) in
  let w23 = wr(w22, 23, 114) in
  let w24 = wr(w23, 24, 100) in
  let w25 = wr(w24, 25, 45) in
  let w26 = wr(w25, 26, 109) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 110) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 116) in
  let w32 = wr(w31, 32, 111) in
  let w33 = wr(w32, 33, 114) in
  let w34 = wr(w33, 34, 121) in
  let w35 = wr(w34, 35, 34) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 115) in
  let w38 = wr(w37, 38, 111) in
  let w39 = wr(w38, 39, 117) in
  let w40 = wr(w39, 40, 114) in
  let w41 = wr(w40, 41, 99) in
  let w42 = wr(w41, 42, 101) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 61) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 34) in
  let w47 = wr(w46, 47, 112) in
  let w48 = wr(w47, 48, 111) in
  let w49 = wr(w48, 49, 108) in
  let w50 = wr(w49, 50, 105) in
  let w51 = wr(w50, 51, 99) in
  let w52 = wr(w51, 52, 121) in
  let w53 = wr(w52, 53, 46) in
  let w54 = wr(w53, 54, 115) in
  let w55 = wr(w54, 55, 101) in
  let w56 = wr(w55, 56, 110) in
  let w57 = wr(w56, 57, 116) in
  let w58 = wr(w57, 58, 105) in
  let w59 = wr(w58, 59, 110) in
  let w60 = wr(w59, 60, 101) in
  let w61 = wr(w60, 61, 108) in
  let w62 = wr(w61, 62, 34) in
  let w63 = wr(w62, 63, 10) in
  let w64 = wr(w63, 64, 101) in
  let w65 = wr(w64, 65, 110) in
  let w66 = wr(w65, 66, 97) in
  let w67 = wr(w66, 67, 98) in
  let w68 = wr(w67, 68, 108) in
  let w69 = wr(w68, 69, 101) in
  let w70 = wr(w69, 70, 95) in
  let w71 = wr(w70, 71, 100) in
  let w72 = wr(w71, 72, 101) in
  let w73 = wr(w72, 73, 98) in
  let w74 = wr(w73, 74, 117) in
  let w75 = wr(w74, 75, 103) in
  let w76 = wr(w75, 76, 32) in
  let w77 = wr(w76, 77, 61) in
  let w78 = wr(w77, 78, 32) in
  let w79 = wr(w78, 79, 116) in
  let w80 = wr(w79, 80, 114) in
  let w81 = wr(w80, 81, 117) in
  let w82 = wr(w81, 82, 101) in
  let w83 = wr(w82, 83, 10) in
  let res = validate_buf(w83, 84) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 7, ok);

fn test_8(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 105) in
  let w4 = wr(w3, 4, 99) in
  let w5 = wr(w4, 5, 121) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 123) in
  let w8 = wr(w7, 8, 10) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 112) in
  let w20 = wr(w19, 20, 49) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 10) in
  let w23 = wr(w22, 23, 125) in
  let w24 = wr(w23, 24, 10) in
  let res = validate_buf(w24, 25) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 8, ok);

fn test_9(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 105) in
  let w4 = wr(w3, 4, 99) in
  let w5 = wr(w4, 5, 121) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 49) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 123) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 110) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 109) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 112) in
  let w25 = wr(w24, 25, 49) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 10) in
  let w28 = wr(w27, 28, 125) in
  let w29 = wr(w28, 29, 10) in
  let w30 = wr(w29, 30, 112) in
  let w31 = wr(w30, 31, 111) in
  let w32 = wr(w31, 32, 108) in
  let w33 = wr(w32, 33, 105) in
  let w34 = wr(w33, 34, 99) in
  let w35 = wr(w34, 35, 121) in
  let w36 = wr(w35, 36, 32) in
  let w37 = wr(w36, 37, 34) in
  let w38 = wr(w37, 38, 112) in
  let w39 = wr(w38, 39, 50) in
  let w40 = wr(w39, 40, 34) in
  let w41 = wr(w40, 41, 32) in
  let w42 = wr(w41, 42, 123) in
  let w43 = wr(w42, 43, 10) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 110) in
  let w47 = wr(w46, 47, 97) in
  let w48 = wr(w47, 48, 109) in
  let w49 = wr(w48, 49, 101) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 61) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 34) in
  let w54 = wr(w53, 54, 112) in
  let w55 = wr(w54, 55, 50) in
  let w56 = wr(w55, 56, 34) in
  let w57 = wr(w56, 57, 10) in
  let w58 = wr(w57, 58, 125) in
  let w59 = wr(w58, 59, 10) in
  let res = validate_buf(w59, 60) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 9, ok);

fn test_10(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 109) in
  let w2 = wr(w1, 2, 112) in
  let w3 = wr(w2, 3, 111) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 104) in
  let w9 = wr(w8, 9, 116) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 112) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 117) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 99) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 61) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 104) in
  let w29 = wr(w28, 29, 116) in
  let w30 = wr(w29, 30, 116) in
  let w31 = wr(w30, 31, 112) in
  let w32 = wr(w31, 32, 46) in
  let w33 = wr(w32, 33, 115) in
  let w34 = wr(w33, 34, 111) in
  let w35 = wr(w34, 35, 34) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 125) in
  let w38 = wr(w37, 38, 10) in
  let w39 = wr(w38, 39, 105) in
  let w40 = wr(w39, 40, 109) in
  let w41 = wr(w40, 41, 112) in
  let w42 = wr(w41, 42, 111) in
  let w43 = wr(w42, 43, 114) in
  let w44 = wr(w43, 44, 116) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 34) in
  let w47 = wr(w46, 47, 106) in
  let w48 = wr(w47, 48, 115) in
  let w49 = wr(w48, 49, 111) in
  let w50 = wr(w49, 50, 110) in
  let w51 = wr(w50, 51, 34) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 123) in
  let w54 = wr(w53, 54, 10) in
  let w55 = wr(w54, 55, 32) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 115) in
  let w58 = wr(w57, 58, 111) in
  let w59 = wr(w58, 59, 117) in
  let w60 = wr(w59, 60, 114) in
  let w61 = wr(w60, 61, 99) in
  let w62 = wr(w61, 62, 101) in
  let w63 = wr(w62, 63, 32) in
  let w64 = wr(w63, 64, 61) in
  let w65 = wr(w64, 65, 32) in
  let w66 = wr(w65, 66, 34) in
  let w67 = wr(w66, 67, 106) in
  let w68 = wr(w67, 68, 115) in
  let w69 = wr(w68, 69, 111) in
  let w70 = wr(w69, 70, 110) in
  let w71 = wr(w70, 71, 46) in
  let w72 = wr(w71, 72, 115) in
  let w73 = wr(w72, 73, 111) in
  let w74 = wr(w73, 74, 34) in
  let w75 = wr(w74, 75, 10) in
  let w76 = wr(w75, 76, 125) in
  let w77 = wr(w76, 77, 10) in
  let res = validate_buf(w77, 78) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 10, ok);

fn test_11(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 109) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 110) in
  let w9 = wr(w8, 9, 118) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 123) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 99) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 112) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 61) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 112) in
  let w26 = wr(w25, 26, 114) in
  let w27 = wr(w26, 27, 111) in
  let w28 = wr(w27, 28, 100) in
  let w29 = wr(w28, 29, 34) in
  let w30 = wr(w29, 30, 10) in
  let w31 = wr(w30, 31, 125) in
  let w32 = wr(w31, 32, 10) in
  let w33 = wr(w32, 33, 112) in
  let w34 = wr(w33, 34, 97) in
  let w35 = wr(w34, 35, 114) in
  let w36 = wr(w35, 36, 97) in
  let w37 = wr(w36, 37, 109) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 34) in
  let w40 = wr(w39, 40, 116) in
  let w41 = wr(w40, 41, 105) in
  let w42 = wr(w41, 42, 101) in
  let w43 = wr(w42, 43, 114) in
  let w44 = wr(w43, 44, 34) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 123) in
  let w47 = wr(w46, 47, 10) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 32) in
  let w50 = wr(w49, 50, 115) in
  let w51 = wr(w50, 51, 99) in
  let w52 = wr(w51, 52, 111) in
  let w53 = wr(w52, 53, 112) in
  let w54 = wr(w53, 54, 101) in
  let w55 = wr(w54, 55, 32) in
  let w56 = wr(w55, 56, 61) in
  let w57 = wr(w56, 57, 32) in
  let w58 = wr(w57, 58, 34) in
  let w59 = wr(w58, 59, 99) in
  let w60 = wr(w59, 60, 111) in
  let w61 = wr(w60, 61, 114) in
  let w62 = wr(w61, 62, 101) in
  let w63 = wr(w62, 63, 34) in
  let w64 = wr(w63, 64, 10) in
  let w65 = wr(w64, 65, 125) in
  let w66 = wr(w65, 66, 10) in
  let res = validate_buf(w66, 67) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 11, ok);

fn test_12(s:ints) -> ints =
  let w0 = wr(s, 0, 111) in
  let w1 = wr(w0, 1, 118) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 100) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 49) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 102) in
  let w21 = wr(w20, 21, 111) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 99) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 109) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 110) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 95) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 118) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 108) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 61) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 34) in
  let w39 = wr(w38, 39, 97) in
  let w40 = wr(w39, 40, 100) in
  let w41 = wr(w40, 41, 118) in
  let w42 = wr(w41, 42, 105) in
  let w43 = wr(w42, 43, 115) in
  let w44 = wr(w43, 44, 111) in
  let w45 = wr(w44, 45, 114) in
  let w46 = wr(w45, 46, 121) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 10) in
  let w49 = wr(w48, 49, 125) in
  let w50 = wr(w49, 50, 10) in
  let w51 = wr(w50, 51, 111) in
  let w52 = wr(w51, 52, 118) in
  let w53 = wr(w52, 53, 101) in
  let w54 = wr(w53, 54, 114) in
  let w55 = wr(w54, 55, 114) in
  let w56 = wr(w55, 56, 105) in
  let w57 = wr(w56, 57, 100) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 32) in
  let w60 = wr(w59, 60, 34) in
  let w61 = wr(w60, 61, 111) in
  let w62 = wr(w61, 62, 50) in
  let w63 = wr(w62, 63, 34) in
  let w64 = wr(w63, 64, 32) in
  let w65 = wr(w64, 65, 123) in
  let w66 = wr(w65, 66, 10) in
  let w67 = wr(w66, 67, 32) in
  let w68 = wr(w67, 68, 32) in
  let w69 = wr(w68, 69, 101) in
  let w70 = wr(w69, 70, 110) in
  let w71 = wr(w70, 71, 102) in
  let w72 = wr(w71, 72, 111) in
  let w73 = wr(w72, 73, 114) in
  let w74 = wr(w73, 74, 99) in
  let w75 = wr(w74, 75, 101) in
  let w76 = wr(w75, 76, 109) in
  let w77 = wr(w76, 77, 101) in
  let w78 = wr(w77, 78, 110) in
  let w79 = wr(w78, 79, 116) in
  let w80 = wr(w79, 80, 95) in
  let w81 = wr(w80, 81, 108) in
  let w82 = wr(w81, 82, 101) in
  let w83 = wr(w82, 83, 118) in
  let w84 = wr(w83, 84, 101) in
  let w85 = wr(w84, 85, 108) in
  let w86 = wr(w85, 86, 32) in
  let w87 = wr(w86, 87, 61) in
  let w88 = wr(w87, 88, 32) in
  let w89 = wr(w88, 89, 34) in
  let w90 = wr(w89, 90, 115) in
  let w91 = wr(w90, 91, 111) in
  let w92 = wr(w91, 92, 102) in
  let w93 = wr(w92, 93, 116) in
  let w94 = wr(w93, 94, 45) in
  let w95 = wr(w94, 95, 109) in
  let w96 = wr(w95, 96, 97) in
  let w97 = wr(w96, 97, 110) in
  let w98 = wr(w97, 98, 100) in
  let w99 = wr(w98, 99, 97) in
  let w100 = wr(w99, 100, 116) in
  let w101 = wr(w100, 101, 111) in
  let w102 = wr(w101, 102, 114) in
  let w103 = wr(w102, 103, 121) in
  let w104 = wr(w103, 104, 34) in
  let w105 = wr(w104, 105, 10) in
  let w106 = wr(w105, 106, 125) in
  let w107 = wr(w106, 107, 10) in
  let res = validate_buf(w107, 108) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 12, ok);

fn test_13(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 110) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 109) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 61) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 10) in
  let w20 = wr(w19, 20, 125) in
  let w21 = wr(w20, 21, 10) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 108) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 109) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 114) in
  let w30 = wr(w29, 30, 121) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 123) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 32) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 97) in
  let w39 = wr(w38, 39, 98) in
  let w40 = wr(w39, 40, 108) in
  let w41 = wr(w40, 41, 101) in
  let w42 = wr(w41, 42, 95) in
  let w43 = wr(w42, 43, 100) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 98) in
  let w46 = wr(w45, 46, 117) in
  let w47 = wr(w46, 47, 103) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 61) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 116) in
  let w52 = wr(w51, 52, 114) in
  let w53 = wr(w52, 53, 117) in
  let w54 = wr(w53, 54, 101) in
  let w55 = wr(w54, 55, 10) in
  let w56 = wr(w55, 56, 125) in
  let w57 = wr(w56, 57, 10) in
  let w58 = wr(w57, 58, 115) in
  let w59 = wr(w58, 59, 101) in
  let w60 = wr(w59, 60, 110) in
  let w61 = wr(w60, 61, 116) in
  let w62 = wr(w61, 62, 105) in
  let w63 = wr(w62, 63, 110) in
  let w64 = wr(w63, 64, 101) in
  let w65 = wr(w64, 65, 108) in
  let w66 = wr(w65, 66, 32) in
  let w67 = wr(w66, 67, 123) in
  let w68 = wr(w67, 68, 10) in
  let w69 = wr(w68, 69, 32) in
  let w70 = wr(w69, 70, 32) in
  let w71 = wr(w70, 71, 101) in
  let w72 = wr(w71, 72, 110) in
  let w73 = wr(w72, 73, 102) in
  let w74 = wr(w73, 74, 111) in
  let w75 = wr(w74, 75, 114) in
  let w76 = wr(w75, 76, 99) in
  let w77 = wr(w76, 77, 101) in
  let w78 = wr(w77, 78, 109) in
  let w79 = wr(w78, 79, 101) in
  let w80 = wr(w79, 80, 110) in
  let w81 = wr(w80, 81, 116) in
  let w82 = wr(w81, 82, 95) in
  let w83 = wr(w82, 83, 108) in
  let w84 = wr(w83, 84, 101) in
  let w85 = wr(w84, 85, 118) in
  let w86 = wr(w85, 86, 101) in
  let w87 = wr(w86, 87, 108) in
  let w88 = wr(w87, 88, 32) in
  let w89 = wr(w88, 89, 61) in
  let w90 = wr(w89, 90, 32) in
  let w91 = wr(w90, 91, 34) in
  let w92 = wr(w91, 92, 104) in
  let w93 = wr(w92, 93, 97) in
  let w94 = wr(w93, 94, 114) in
  let w95 = wr(w94, 95, 100) in
  let w96 = wr(w95, 96, 45) in
  let w97 = wr(w96, 97, 109) in
  let w98 = wr(w97, 98, 97) in
  let w99 = wr(w98, 99, 110) in
  let w100 = wr(w99, 100, 100) in
  let w101 = wr(w100, 101, 97) in
  let w102 = wr(w101, 102, 116) in
  let w103 = wr(w102, 103, 111) in
  let w104 = wr(w103, 104, 114) in
  let w105 = wr(w104, 105, 121) in
  let w106 = wr(w105, 106, 34) in
  let w107 = wr(w106, 107, 10) in
  let w108 = wr(w107, 108, 125) in
  let w109 = wr(w108, 109, 10) in
  let res = validate_buf(w109, 110) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 13, ok);

fn test_14(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 105) in
  let w4 = wr(w3, 4, 99) in
  let w5 = wr(w4, 5, 121) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 105) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 125) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 109) in
  let w19 = wr(w18, 19, 112) in
  let w20 = wr(w19, 20, 111) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 123) in
  let w25 = wr(w24, 25, 125) in
  let w26 = wr(w25, 26, 10) in
  let w27 = wr(w26, 27, 112) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 114) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 109) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 107) in
  let w35 = wr(w34, 35, 49) in
  let w36 = wr(w35, 36, 34) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 123) in
  let w39 = wr(w38, 39, 125) in
  let w40 = wr(w39, 40, 10) in
  let w41 = wr(w40, 41, 111) in
  let w42 = wr(w41, 42, 118) in
  let w43 = wr(w42, 43, 101) in
  let w44 = wr(w43, 44, 114) in
  let w45 = wr(w44, 45, 114) in
  let w46 = wr(w45, 46, 105) in
  let w47 = wr(w46, 47, 100) in
  let w48 = wr(w47, 48, 101) in
  let w49 = wr(w48, 49, 32) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 111) in
  let w52 = wr(w51, 52, 49) in
  let w53 = wr(w52, 53, 34) in
  let w54 = wr(w53, 54, 32) in
  let w55 = wr(w54, 55, 123) in
  let w56 = wr(w55, 56, 125) in
  let w57 = wr(w56, 57, 10) in
  let res = validate_buf(w57, 58) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 14, ok);

fn test_15(s:ints) -> ints =
  let w0 = wr(s, 0, 35) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 111) in
  let w4 = wr(w3, 4, 112) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 99) in
  let w7 = wr(w6, 7, 111) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 116) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 109) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 61) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 49) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 35) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 105) in
  let w29 = wr(w28, 29, 110) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 105) in
  let w32 = wr(w31, 32, 110) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 10) in
  let w35 = wr(w34, 35, 47) in
  let w36 = wr(w35, 36, 47) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 108) in
  let w40 = wr(w39, 40, 97) in
  let w41 = wr(w40, 41, 115) in
  let w42 = wr(w41, 42, 104) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 99) in
  let w45 = wr(w44, 45, 111) in
  let w46 = wr(w45, 46, 109) in
  let w47 = wr(w46, 47, 109) in
  let w48 = wr(w47, 48, 101) in
  let w49 = wr(w48, 49, 110) in
  let w50 = wr(w49, 50, 116) in
  let w51 = wr(w50, 51, 10) in
  let w52 = wr(w51, 52, 101) in
  let w53 = wr(w52, 53, 110) in
  let w54 = wr(w53, 54, 97) in
  let w55 = wr(w54, 55, 98) in
  let w56 = wr(w55, 56, 108) in
  let w57 = wr(w56, 57, 101) in
  let w58 = wr(w57, 58, 95) in
  let w59 = wr(w58, 59, 100) in
  let w60 = wr(w59, 60, 101) in
  let w61 = wr(w60, 61, 98) in
  let w62 = wr(w61, 62, 117) in
  let w63 = wr(w62, 63, 103) in
  let w64 = wr(w63, 64, 32) in
  let w65 = wr(w64, 65, 61) in
  let w66 = wr(w65, 66, 32) in
  let w67 = wr(w66, 67, 102) in
  let w68 = wr(w67, 68, 97) in
  let w69 = wr(w68, 69, 108) in
  let w70 = wr(w69, 70, 115) in
  let w71 = wr(w70, 71, 101) in
  let w72 = wr(w71, 72, 10) in
  let res = validate_buf(w72, 73) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 15, ok);

fn test_16(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 123) in
  let w10 = wr(w9, 10, 13) in
  let w11 = wr(w10, 11, 10) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 99) in
  let w16 = wr(w15, 16, 111) in
  let w17 = wr(w16, 17, 112) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 61) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 117) in
  let w25 = wr(w24, 25, 98) in
  let w26 = wr(w25, 26, 109) in
  let w27 = wr(w26, 27, 105) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 45) in
  let w30 = wr(w29, 30, 106) in
  let w31 = wr(w30, 31, 111) in
  let w32 = wr(w31, 32, 98) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 13) in
  let w35 = wr(w34, 35, 10) in
  let w36 = wr(w35, 36, 125) in
  let w37 = wr(w36, 37, 13) in
  let w38 = wr(w37, 38, 10) in
  let res = validate_buf(w38, 39) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 16, ok);

fn test_17(s:ints) -> ints =
  let w0 = wr(s, 0, 9) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 109) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 61) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 105) in
  let w12 = wr(w11, 12, 110) in
  let w13 = wr(w12, 13, 100) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 100) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 10) in
  let w21 = wr(w20, 21, 9) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 111) in
  let w26 = wr(w25, 26, 117) in
  let w27 = wr(w26, 27, 114) in
  let w28 = wr(w27, 28, 99) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 61) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 114) in
  let w35 = wr(w34, 35, 117) in
  let w36 = wr(w35, 36, 108) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 46) in
  let w40 = wr(w39, 40, 115) in
  let w41 = wr(w40, 41, 101) in
  let w42 = wr(w41, 42, 110) in
  let w43 = wr(w42, 43, 116) in
  let w44 = wr(w43, 44, 105) in
  let w45 = wr(w44, 45, 110) in
  let w46 = wr(w45, 46, 101) in
  let w47 = wr(w46, 47, 108) in
  let w48 = wr(w47, 48, 34) in
  let w49 = wr(w48, 49, 10) in
  let res = validate_buf(w49, 50) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 17, ok);

fn test_18(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 99) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 112) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 113) in
  let w16 = wr(w15, 16, 117) in
  let w17 = wr(w16, 17, 111) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 100) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 92) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 110) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 105) in
  let w29 = wr(w28, 29, 110) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 92) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 32) in
  let w35 = wr(w34, 35, 112) in
  let w36 = wr(w35, 36, 111) in
  let w37 = wr(w36, 37, 108) in
  let w38 = wr(w37, 38, 105) in
  let w39 = wr(w38, 39, 99) in
  let w40 = wr(w39, 40, 121) in
  let w41 = wr(w40, 41, 34) in
  let w42 = wr(w41, 42, 10) in
  let res = validate_buf(w42, 43) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 18, ok);

fn test_19(s:ints) -> ints =
  let w0 = wr(s, 0, 32) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 10) in
  let w4 = wr(w3, 4, 9) in
  let w5 = wr(w4, 5, 10) in
  let w6 = wr(w5, 6, 35) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 111) in
  let w9 = wr(w8, 9, 110) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 121) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 99) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 109) in
  let w16 = wr(w15, 16, 109) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 110) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 10) in
  let w22 = wr(w21, 22, 47) in
  let w23 = wr(w22, 23, 47) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 97) in
  let w26 = wr(w25, 26, 110) in
  let w27 = wr(w26, 27, 111) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 104) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 114) in
  let w32 = wr(w31, 32, 10) in
  let res = validate_buf(w32, 33) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 19, ok);

fn test_20(s:ints) -> ints =
  let w0 = wr(s, 0, 110) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 109) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 110) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 45) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 105) in
  let w15 = wr(w14, 15, 108) in
  let w16 = wr(w15, 16, 105) in
  let w17 = wr(w16, 17, 110) in
  let w18 = wr(w17, 18, 103) in
  let w19 = wr(w18, 19, 45) in
  let w20 = wr(w19, 20, 110) in
  let w21 = wr(w20, 21, 108) in
  let w22 = wr(w21, 22, 34) in
  let res = validate_buf(w22, 23) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 20, ok);

fn test_21(s:ints) -> ints =
  let w0 = wr(s, 0, 110) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 109) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 110) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 45) in
  let w11 = wr(w10, 11, 49) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 99) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 105) in
  let w20 = wr(w19, 20, 112) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 111) in
  let w24 = wr(w23, 24, 110) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 115) in
  let w32 = wr(w31, 32, 99) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 10) in
  let w35 = wr(w34, 35, 115) in
  let w36 = wr(w35, 36, 99) in
  let w37 = wr(w36, 37, 111) in
  let w38 = wr(w37, 38, 112) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 61) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 34) in
  let w44 = wr(w43, 44, 115) in
  let w45 = wr(w44, 45, 117) in
  let w46 = wr(w45, 46, 98) in
  let w47 = wr(w46, 47, 109) in
  let w48 = wr(w47, 48, 105) in
  let w49 = wr(w48, 49, 116) in
  let w50 = wr(w49, 50, 45) in
  let w51 = wr(w50, 51, 106) in
  let w52 = wr(w51, 52, 111) in
  let w53 = wr(w52, 53, 98) in
  let w54 = wr(w53, 54, 34) in
  let w55 = wr(w54, 55, 10) in
  let w56 = wr(w55, 56, 101) in
  let w57 = wr(w56, 57, 110) in
  let w58 = wr(w57, 58, 102) in
  let w59 = wr(w58, 59, 111) in
  let w60 = wr(w59, 60, 114) in
  let w61 = wr(w60, 61, 99) in
  let w62 = wr(w61, 62, 101) in
  let w63 = wr(w62, 63, 109) in
  let w64 = wr(w63, 64, 101) in
  let w65 = wr(w64, 65, 110) in
  let w66 = wr(w65, 66, 116) in
  let w67 = wr(w66, 67, 95) in
  let w68 = wr(w67, 68, 108) in
  let w69 = wr(w68, 69, 101) in
  let w70 = wr(w69, 70, 118) in
  let w71 = wr(w70, 71, 101) in
  let w72 = wr(w71, 72, 108) in
  let w73 = wr(w72, 73, 32) in
  let w74 = wr(w73, 74, 61) in
  let w75 = wr(w74, 75, 32) in
  let w76 = wr(w75, 76, 34) in
  let w77 = wr(w76, 77, 115) in
  let w78 = wr(w77, 78, 111) in
  let w79 = wr(w78, 79, 102) in
  let w80 = wr(w79, 80, 116) in
  let w81 = wr(w80, 81, 45) in
  let w82 = wr(w81, 82, 109) in
  let w83 = wr(w82, 83, 97) in
  let w84 = wr(w83, 84, 110) in
  let w85 = wr(w84, 85, 100) in
  let w86 = wr(w85, 86, 97) in
  let w87 = wr(w86, 87, 116) in
  let w88 = wr(w87, 88, 111) in
  let w89 = wr(w88, 89, 114) in
  let w90 = wr(w89, 90, 121) in
  let w91 = wr(w90, 91, 34) in
  let w92 = wr(w91, 92, 10) in
  let w93 = wr(w92, 93, 115) in
  let w94 = wr(w93, 94, 111) in
  let w95 = wr(w94, 95, 117) in
  let w96 = wr(w95, 96, 114) in
  let w97 = wr(w96, 97, 99) in
  let w98 = wr(w97, 98, 101) in
  let w99 = wr(w98, 99, 32) in
  let w100 = wr(w99, 100, 61) in
  let w101 = wr(w100, 101, 32) in
  let w102 = wr(w101, 102, 34) in
  let w103 = wr(w102, 103, 97) in
  let w104 = wr(w103, 104, 46) in
  let w105 = wr(w104, 105, 115) in
  let w106 = wr(w105, 106, 101) in
  let w107 = wr(w106, 107, 110) in
  let w108 = wr(w107, 108, 116) in
  let w109 = wr(w108, 109, 105) in
  let w110 = wr(w109, 110, 110) in
  let w111 = wr(w110, 111, 101) in
  let w112 = wr(w111, 112, 108) in
  let w113 = wr(w112, 113, 34) in
  let w114 = wr(w113, 114, 10) in
  let w115 = wr(w114, 115, 101) in
  let w116 = wr(w115, 116, 110) in
  let w117 = wr(w116, 117, 97) in
  let w118 = wr(w117, 118, 98) in
  let w119 = wr(w118, 119, 108) in
  let w120 = wr(w119, 120, 101) in
  let w121 = wr(w120, 121, 95) in
  let w122 = wr(w121, 122, 100) in
  let w123 = wr(w122, 123, 101) in
  let w124 = wr(w123, 124, 98) in
  let w125 = wr(w124, 125, 117) in
  let w126 = wr(w125, 126, 103) in
  let w127 = wr(w126, 127, 32) in
  let w128 = wr(w127, 128, 61) in
  let w129 = wr(w128, 129, 32) in
  let w130 = wr(w129, 130, 102) in
  let w131 = wr(w130, 131, 97) in
  let w132 = wr(w131, 132, 108) in
  let w133 = wr(w132, 133, 115) in
  let w134 = wr(w133, 134, 101) in
  let w135 = wr(w134, 135, 10) in
  let res = validate_buf(w135, 136) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 21, ok);

fn test_22(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 105) in
  let w4 = wr(w3, 4, 99) in
  let w5 = wr(w4, 5, 121) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 109) in
  let w12 = wr(w11, 12, 45) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 123) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 35) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 110) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 116) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 100) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 99) in
  let w30 = wr(w29, 30, 111) in
  let w31 = wr(w30, 31, 109) in
  let w32 = wr(w31, 32, 109) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 110) in
  let w35 = wr(w34, 35, 116) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 115) in
  let w40 = wr(w39, 40, 111) in
  let w41 = wr(w40, 41, 117) in
  let w42 = wr(w41, 42, 114) in
  let w43 = wr(w42, 43, 99) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 61) in
  let w47 = wr(w46, 47, 32) in
  let w48 = wr(w47, 48, 34) in
  let w49 = wr(w48, 49, 116) in
  let w50 = wr(w49, 50, 101) in
  let w51 = wr(w50, 51, 97) in
  let w52 = wr(w51, 52, 109) in
  let w53 = wr(w52, 53, 46) in
  let w54 = wr(w53, 54, 115) in
  let w55 = wr(w54, 55, 101) in
  let w56 = wr(w55, 56, 110) in
  let w57 = wr(w56, 57, 116) in
  let w58 = wr(w57, 58, 105) in
  let w59 = wr(w58, 59, 110) in
  let w60 = wr(w59, 60, 101) in
  let w61 = wr(w60, 61, 108) in
  let w62 = wr(w61, 62, 34) in
  let w63 = wr(w62, 63, 10) in
  let w64 = wr(w63, 64, 125) in
  let w65 = wr(w64, 65, 10) in
  let res = validate_buf(w65, 66) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 22, ok);

fn test_23(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 109) in
  let w2 = wr(w1, 2, 112) in
  let w3 = wr(w2, 3, 111) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 123) in
  let w8 = wr(w7, 8, 10) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 110) in
  let w24 = wr(w23, 24, 103) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 10) in
  let w28 = wr(w27, 28, 125) in
  let w29 = wr(w28, 29, 10) in
  let res = validate_buf(w29, 30) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 23, ok);

fn test_24(s:ints) -> ints =
  let w0 = wr(s, 0, 111) in
  let w1 = wr(w0, 1, 118) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 100) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 123) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 98) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 95) in
  let w20 = wr(w19, 20, 100) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 98) in
  let w23 = wr(w22, 23, 117) in
  let w24 = wr(w23, 24, 103) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 114) in
  let w30 = wr(w29, 30, 117) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 10) in
  let w33 = wr(w32, 33, 125) in
  let w34 = wr(w33, 34, 10) in
  let res = validate_buf(w34, 35) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 24, ok);

fn test_25(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 125) in
  let w7 = wr(w6, 7, 10) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 97) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 123) in
  let w14 = wr(w13, 14, 125) in
  let w15 = wr(w14, 15, 10) in
  let res = validate_buf(w15, 16) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 25, ok);

fn test_26(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 109) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 121) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 123) in
  let w11 = wr(w10, 11, 125) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 108) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 121) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 123) in
  let w24 = wr(w23, 24, 125) in
  let w25 = wr(w24, 25, 10) in
  let res = validate_buf(w25, 26) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 26, ok);

fn test_27(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 123) in
  let w10 = wr(w9, 10, 125) in
  let w11 = wr(w10, 11, 10) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 105) in
  let w17 = wr(w16, 17, 110) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 108) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 123) in
  let w22 = wr(w21, 22, 125) in
  let w23 = wr(w22, 23, 10) in
  let res = validate_buf(w23, 24) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 27, ok);

fn test_28(s:ints) -> ints =
  let w0 = wr(s, 0, 110) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 109) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 98) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 10) in
  let res = validate_buf(w21, 22) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 28, ok);

fn test_29(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 99) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 112) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 100) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 99) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 112) in
  let w25 = wr(w24, 25, 116) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 111) in
  let w28 = wr(w27, 28, 110) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 98) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 10) in
  let res = validate_buf(w35, 36) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 29, ok);

fn test_30(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 99) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 61) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 34) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 10) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 99) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 112) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 98) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 10) in
  let res = validate_buf(w23, 24) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 30, ok);

fn test_31(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 102) in
  let w3 = wr(w2, 3, 111) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 109) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 110) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 108) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 118) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 108) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 118) in
  let w24 = wr(w23, 24, 105) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 111) in
  let w27 = wr(w26, 27, 114) in
  let w28 = wr(w27, 28, 121) in
  let w29 = wr(w28, 29, 34) in
  let w30 = wr(w29, 30, 10) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 110) in
  let w33 = wr(w32, 33, 102) in
  let w34 = wr(w33, 34, 111) in
  let w35 = wr(w34, 35, 114) in
  let w36 = wr(w35, 36, 99) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 109) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 110) in
  let w41 = wr(w40, 41, 116) in
  let w42 = wr(w41, 42, 95) in
  let w43 = wr(w42, 43, 108) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 118) in
  let w46 = wr(w45, 46, 101) in
  let w47 = wr(w46, 47, 108) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 61) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 34) in
  let w52 = wr(w51, 52, 104) in
  let w53 = wr(w52, 53, 97) in
  let w54 = wr(w53, 54, 114) in
  let w55 = wr(w54, 55, 100) in
  let w56 = wr(w55, 56, 45) in
  let w57 = wr(w56, 57, 109) in
  let w58 = wr(w57, 58, 97) in
  let w59 = wr(w58, 59, 110) in
  let w60 = wr(w59, 60, 100) in
  let w61 = wr(w60, 61, 97) in
  let w62 = wr(w61, 62, 116) in
  let w63 = wr(w62, 63, 111) in
  let w64 = wr(w63, 64, 114) in
  let w65 = wr(w64, 65, 121) in
  let w66 = wr(w65, 66, 34) in
  let w67 = wr(w66, 67, 10) in
  let res = validate_buf(w67, 68) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 31, ok);

fn test_32(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 117) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 99) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 61) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 46) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 105) in
  let w17 = wr(w16, 17, 110) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 108) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 10) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 111) in
  let w24 = wr(w23, 24, 117) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 99) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 98) in
  let w33 = wr(w32, 33, 46) in
  let w34 = wr(w33, 34, 115) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 110) in
  let w37 = wr(w36, 37, 116) in
  let w38 = wr(w37, 38, 105) in
  let w39 = wr(w38, 39, 110) in
  let w40 = wr(w39, 40, 101) in
  let w41 = wr(w40, 41, 108) in
  let w42 = wr(w41, 42, 34) in
  let w43 = wr(w42, 43, 10) in
  let res = validate_buf(w43, 44) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 32, ok);

fn test_33(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 98) in
  let w4 = wr(w3, 4, 108) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 100) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 98) in
  let w10 = wr(w9, 10, 117) in
  let w11 = wr(w10, 11, 103) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 114) in
  let w17 = wr(w16, 17, 117) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 10) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 110) in
  let w22 = wr(w21, 22, 97) in
  let w23 = wr(w22, 23, 98) in
  let w24 = wr(w23, 24, 108) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 95) in
  let w27 = wr(w26, 27, 100) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 98) in
  let w30 = wr(w29, 30, 117) in
  let w31 = wr(w30, 31, 103) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 61) in
  let w34 = wr(w33, 34, 32) in
  let w35 = wr(w34, 35, 102) in
  let w36 = wr(w35, 36, 97) in
  let w37 = wr(w36, 37, 108) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 10) in
  let res = validate_buf(w40, 41) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 33, ok);

fn test_34(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 111) in
  let w5 = wr(w4, 5, 119) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 98) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 99) in
  let w12 = wr(w11, 12, 107) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 125) in
  let w16 = wr(w15, 16, 10) in
  let res = validate_buf(w16, 17) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 34, ok);

fn test_35(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 111) in
  let w5 = wr(w4, 5, 119) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 107) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 121) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 120) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 10) in
  let res = validate_buf(w17, 18) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 35, ok);

fn test_36(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 34) in
  let w6 = wr(w5, 6, 108) in
  let w7 = wr(w6, 7, 97) in
  let w8 = wr(w7, 8, 98) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 100) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 123) in
  let w16 = wr(w15, 16, 125) in
  let w17 = wr(w16, 17, 10) in
  let res = validate_buf(w17, 18) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 36, ok);

fn test_37(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 97) in
  let w12 = wr(w11, 12, 98) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 108) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 100) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 123) in
  let w20 = wr(w19, 20, 125) in
  let w21 = wr(w20, 21, 10) in
  let res = validate_buf(w21, 22) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 37, ok);

fn test_38(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 109) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 121) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 123) in
  let w11 = wr(w10, 11, 10) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 109) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 61) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 10) in
  let res = validate_buf(w24, 25) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 38, ok);

fn test_39(s:ints) -> ints =
  let w0 = wr(s, 0, 125) in
  let w1 = wr(w0, 1, 10) in
  let res = validate_buf(w1, 2) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 39, ok);

fn test_40(s:ints) -> ints =
  let w0 = wr(s, 0, 110) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 109) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 98) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 100) in
  let w11 = wr(w10, 11, 0) in
  let w12 = wr(w11, 12, 98) in
  let w13 = wr(w12, 13, 121) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 10) in
  let res = validate_buf(w17, 18) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 40, ok);

fn test_41(s:ints) -> ints =
  let w0 = wr(s, 0, 110) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 109) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 98) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 100) in
  let w11 = wr(w10, 11, 127) in
  let w12 = wr(w11, 12, 100) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 108) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let res = validate_buf(w16, 17) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 41, ok);

fn test_42(s:ints) -> ints =
  let w0 = wr(s, 0, 110) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 109) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 98) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 13) in
  let w13 = wr(w12, 13, 99) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let res = validate_buf(w16, 17) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 42, ok);

fn test_43(s:ints) -> ints =
  let w0 = wr(s, 0, 110) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 109) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 110) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 108) in
  let w12 = wr(w11, 12, 111) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 100) in
  let w16 = wr(w15, 16, 10) in
  let res = validate_buf(w16, 17) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 43, ok);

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
  let h7 = wr(h6, 7943, 1314082388) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
