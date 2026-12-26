// Standalone pure-GS zero-libc HashiCorp Vault LDAP auth method .hcl configuration validator
// Subsystem: selfhost-pure-gs/integrations/vault-ldap-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn match_item(s:ints, ks:int, kl:int) -> int =
  (kl == 3 && rd(s, ks + 0) == 117 && rd(s, ks + 1) == 114 && rd(s, ks + 2) == 108) ? 0 :
  (kl == 6 && rd(s, ks + 0) == 98 && rd(s, ks + 1) == 105 && rd(s, ks + 2) == 110 && rd(s, ks + 3) == 100 && rd(s, ks + 4) == 100 && rd(s, ks + 5) == 110) ? 1 :
  (kl == 8 && rd(s, ks + 0) == 98 && rd(s, ks + 1) == 105 && rd(s, ks + 2) == 110 && rd(s, ks + 3) == 100 && rd(s, ks + 4) == 112 && rd(s, ks + 5) == 97 && rd(s, ks + 6) == 115 && rd(s, ks + 7) == 115) ? 2 :
  (kl == 6 && rd(s, ks + 0) == 117 && rd(s, ks + 1) == 115 && rd(s, ks + 2) == 101 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 100 && rd(s, ks + 5) == 110) ? 3 :
  (kl == 8 && rd(s, ks + 0) == 117 && rd(s, ks + 1) == 115 && rd(s, ks + 2) == 101 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 97 && rd(s, ks + 5) == 116 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 114) ? 4 :
  (kl == 7 && rd(s, ks + 0) == 103 && rd(s, ks + 1) == 114 && rd(s, ks + 2) == 111 && rd(s, ks + 3) == 117 && rd(s, ks + 4) == 112 && rd(s, ks + 5) == 100 && rd(s, ks + 6) == 110) ? 5 :
  (kl == 9 && rd(s, ks + 0) == 103 && rd(s, ks + 1) == 114 && rd(s, ks + 2) == 111 && rd(s, ks + 3) == 117 && rd(s, ks + 4) == 112 && rd(s, ks + 5) == 97 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 116 && rd(s, ks + 8) == 114) ? 6 :
  (kl == 11 && rd(s, ks + 0) == 103 && rd(s, ks + 1) == 114 && rd(s, ks + 2) == 111 && rd(s, ks + 3) == 117 && rd(s, ks + 4) == 112 && rd(s, ks + 5) == 102 && rd(s, ks + 6) == 105 && rd(s, ks + 7) == 108 && rd(s, ks + 8) == 116 && rd(s, ks + 9) == 101 && rd(s, ks + 10) == 114) ? 7 :
  (kl == 8 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 116 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 116 && rd(s, ks + 5) == 116 && rd(s, ks + 6) == 108 && rd(s, ks + 7) == 115) ? 8 :
  (kl == 12 && rd(s, ks + 0) == 105 && rd(s, ks + 1) == 110 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 99 && rd(s, ks + 5) == 117 && rd(s, ks + 6) == 114 && rd(s, ks + 7) == 101 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 116 && rd(s, ks + 10) == 108 && rd(s, ks + 11) == 115) ? 9 :
  (kl == 11 && rd(s, ks + 0) == 99 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 114 && rd(s, ks + 3) == 116 && rd(s, ks + 4) == 105 && rd(s, ks + 5) == 102 && rd(s, ks + 6) == 105 && rd(s, ks + 7) == 99 && rd(s, ks + 8) == 97 && rd(s, ks + 9) == 116 && rd(s, ks + 10) == 101) ? 10 :
  (kl == 15 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 108 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 109 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 110 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 118 && rd(s, ks + 9) == 101 && rd(s, ks + 10) == 114 && rd(s, ks + 11) == 115 && rd(s, ks + 12) == 105 && rd(s, ks + 13) == 111 && rd(s, ks + 14) == 110) ? 11 :
  -1;

fn item_kind(iid:int) -> int =
  (iid == 0) ? 3 :
  (iid == 1) ? 3 :
  (iid == 2) ? 3 :
  (iid == 3) ? 3 :
  (iid == 4) ? 3 :
  (iid == 5) ? 3 :
  (iid == 6) ? 3 :
  (iid == 7) ? 3 :
  (iid == 8) ? 3 :
  (iid == 9) ? 3 :
  (iid == 10) ? 3 :
  (iid == 11) ? 3 :
  0;

fn item_slot(iid:int) -> int =
  (iid == 0) ? 0 :
  (iid == 1) ? 1 :
  (iid == 2) ? 2 :
  (iid == 3) ? 3 :
  (iid == 4) ? 4 :
  (iid == 5) ? 5 :
  (iid == 6) ? 6 :
  (iid == 7) ? 7 :
  (iid == 8) ? 8 :
  (iid == 9) ? 9 :
  (iid == 10) ? 10 :
  (iid == 11) ? 11 :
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
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 112) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 58) in
  let w13 = wr(w12, 13, 47) in
  let w14 = wr(w13, 14, 47) in
  let w15 = wr(w14, 15, 108) in
  let w16 = wr(w15, 16, 100) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 112) in
  let w19 = wr(w18, 19, 46) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 120) in
  let w22 = wr(w21, 22, 97) in
  let w23 = wr(w22, 23, 109) in
  let w24 = wr(w23, 24, 112) in
  let w25 = wr(w24, 25, 108) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 46) in
  let w28 = wr(w27, 28, 99) in
  let w29 = wr(w28, 29, 111) in
  let w30 = wr(w29, 30, 109) in
  let w31 = wr(w30, 31, 58) in
  let w32 = wr(w31, 32, 54) in
  let w33 = wr(w32, 33, 51) in
  let w34 = wr(w33, 34, 54) in
  let w35 = wr(w34, 35, 34) in
  let w36 = wr(w35, 36, 10) in
  let res = validate_buf(w36, 37) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 1, ok);

fn test_2(s:ints) -> ints =
  let w0 = wr(s, 0, 98) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 100) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 61) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 118) in
  let w14 = wr(w13, 14, 97) in
  let w15 = wr(w14, 15, 117) in
  let w16 = wr(w15, 16, 108) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 44) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 117) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 118) in
  let w24 = wr(w23, 24, 99) in
  let w25 = wr(w24, 25, 44) in
  let w26 = wr(w25, 26, 100) in
  let w27 = wr(w26, 27, 99) in
  let w28 = wr(w27, 28, 61) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 120) in
  let w31 = wr(w30, 31, 97) in
  let w32 = wr(w31, 32, 109) in
  let w33 = wr(w32, 33, 112) in
  let w34 = wr(w33, 34, 108) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 44) in
  let w37 = wr(w36, 37, 100) in
  let w38 = wr(w37, 38, 99) in
  let w39 = wr(w38, 39, 61) in
  let w40 = wr(w39, 40, 99) in
  let w41 = wr(w40, 41, 111) in
  let w42 = wr(w41, 42, 109) in
  let w43 = wr(w42, 43, 34) in
  let w44 = wr(w43, 44, 10) in
  let res = validate_buf(w44, 45) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 2, ok);

fn test_3(s:ints) -> ints =
  let w0 = wr(s, 0, 98) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 112) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 61) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 51) in
  let w14 = wr(w13, 14, 99) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 51) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 45) in
  let w19 = wr(w18, 19, 112) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 10) in
  let res = validate_buf(w24, 25) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 3, ok);

fn test_4(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 100) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 61) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 117) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 117) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 114) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 44) in
  let w19 = wr(w18, 19, 100) in
  let w20 = wr(w19, 20, 99) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 120) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 109) in
  let w26 = wr(w25, 26, 112) in
  let w27 = wr(w26, 27, 108) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 44) in
  let w30 = wr(w29, 30, 100) in
  let w31 = wr(w30, 31, 99) in
  let w32 = wr(w31, 32, 61) in
  let w33 = wr(w32, 33, 99) in
  let w34 = wr(w33, 34, 111) in
  let w35 = wr(w34, 35, 109) in
  let w36 = wr(w35, 36, 34) in
  let w37 = wr(w36, 37, 10) in
  let res = validate_buf(w37, 38) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 4, ok);

fn test_5(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 61) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 117) in
  let w13 = wr(w12, 13, 105) in
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let res = validate_buf(w16, 17) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 5, ok);

fn test_6(s:ints) -> ints =
  let w0 = wr(s, 0, 103) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 117) in
  let w4 = wr(w3, 4, 112) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 61) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 117) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 103) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 111) in
  let w17 = wr(w16, 17, 117) in
  let w18 = wr(w17, 18, 112) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 44) in
  let w21 = wr(w20, 21, 100) in
  let w22 = wr(w21, 22, 99) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 120) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 109) in
  let w28 = wr(w27, 28, 112) in
  let w29 = wr(w28, 29, 108) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 44) in
  let w32 = wr(w31, 32, 100) in
  let w33 = wr(w32, 33, 99) in
  let w34 = wr(w33, 34, 61) in
  let w35 = wr(w34, 35, 99) in
  let w36 = wr(w35, 36, 111) in
  let w37 = wr(w36, 37, 109) in
  let w38 = wr(w37, 38, 34) in
  let w39 = wr(w38, 39, 10) in
  let res = validate_buf(w39, 40) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 6, ok);

fn test_7(s:ints) -> ints =
  let w0 = wr(s, 0, 103) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 117) in
  let w4 = wr(w3, 4, 112) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 114) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 61) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 99) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let res = validate_buf(w16, 17) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 7, ok);

fn test_8(s:ints) -> ints =
  let w0 = wr(s, 0, 103) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 117) in
  let w4 = wr(w3, 4, 112) in
  let w5 = wr(w4, 5, 102) in
  let w6 = wr(w5, 6, 105) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 40) in
  let w16 = wr(w15, 16, 38) in
  let w17 = wr(w16, 17, 40) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 98) in
  let w20 = wr(w19, 20, 106) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 99) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 67) in
  let w25 = wr(w24, 25, 108) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 115) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 103) in
  let w31 = wr(w30, 31, 114) in
  let w32 = wr(w31, 32, 111) in
  let w33 = wr(w32, 33, 117) in
  let w34 = wr(w33, 34, 112) in
  let w35 = wr(w34, 35, 41) in
  let w36 = wr(w35, 36, 40) in
  let w37 = wr(w36, 37, 109) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 109) in
  let w40 = wr(w39, 40, 98) in
  let w41 = wr(w40, 41, 101) in
  let w42 = wr(w41, 42, 114) in
  let w43 = wr(w42, 43, 61) in
  let w44 = wr(w43, 44, 123) in
  let w45 = wr(w44, 45, 123) in
  let w46 = wr(w45, 46, 46) in
  let w47 = wr(w46, 47, 85) in
  let w48 = wr(w47, 48, 115) in
  let w49 = wr(w48, 49, 101) in
  let w50 = wr(w49, 50, 114) in
  let w51 = wr(w50, 51, 68) in
  let w52 = wr(w51, 52, 78) in
  let w53 = wr(w52, 53, 125) in
  let w54 = wr(w53, 54, 125) in
  let w55 = wr(w54, 55, 41) in
  let w56 = wr(w55, 56, 41) in
  let w57 = wr(w56, 57, 34) in
  let w58 = wr(w57, 58, 10) in
  let res = validate_buf(w58, 59) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 8, ok);

fn test_9(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 116) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 108) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 61) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 117) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 10) in
  let res = validate_buf(w15, 16) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 9, ok);

fn test_10(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 99) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 114) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 116) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 102) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 10) in
  let res = validate_buf(w20, 21) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 10, ok);

fn test_11(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 102) in
  let w6 = wr(w5, 6, 105) in
  let w7 = wr(w6, 7, 99) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 116) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 45) in
  let w16 = wr(w15, 16, 45) in
  let w17 = wr(w16, 17, 45) in
  let w18 = wr(w17, 18, 45) in
  let w19 = wr(w18, 19, 45) in
  let w20 = wr(w19, 20, 66) in
  let w21 = wr(w20, 21, 69) in
  let w22 = wr(w21, 22, 71) in
  let w23 = wr(w22, 23, 73) in
  let w24 = wr(w23, 24, 78) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 67) in
  let w27 = wr(w26, 27, 69) in
  let w28 = wr(w27, 28, 82) in
  let w29 = wr(w28, 29, 84) in
  let w30 = wr(w29, 30, 45) in
  let w31 = wr(w30, 31, 45) in
  let w32 = wr(w31, 32, 45) in
  let w33 = wr(w32, 33, 45) in
  let w34 = wr(w33, 34, 45) in
  let w35 = wr(w34, 35, 92) in
  let w36 = wr(w35, 36, 110) in
  let w37 = wr(w36, 37, 65) in
  let w38 = wr(w37, 38, 66) in
  let w39 = wr(w38, 39, 67) in
  let w40 = wr(w39, 40, 92) in
  let w41 = wr(w40, 41, 110) in
  let w42 = wr(w41, 42, 45) in
  let w43 = wr(w42, 43, 45) in
  let w44 = wr(w43, 44, 45) in
  let w45 = wr(w44, 45, 45) in
  let w46 = wr(w45, 46, 45) in
  let w47 = wr(w46, 47, 69) in
  let w48 = wr(w47, 48, 78) in
  let w49 = wr(w48, 49, 68) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 67) in
  let w52 = wr(w51, 52, 69) in
  let w53 = wr(w52, 53, 82) in
  let w54 = wr(w53, 54, 84) in
  let w55 = wr(w54, 55, 45) in
  let w56 = wr(w55, 56, 45) in
  let w57 = wr(w56, 57, 45) in
  let w58 = wr(w57, 58, 45) in
  let w59 = wr(w58, 59, 45) in
  let w60 = wr(w59, 60, 34) in
  let w61 = wr(w60, 61, 10) in
  let res = validate_buf(w61, 62) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 11, ok);

fn test_12(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 109) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 118) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 111) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 49) in
  let w23 = wr(w22, 23, 50) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 10) in
  let res = validate_buf(w25, 26) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 12, ok);

fn test_13(s:ints) -> ints =
  let w0 = wr(s, 0, 35) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 86) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 108) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 76) in
  let w9 = wr(w8, 9, 68) in
  let w10 = wr(w9, 10, 65) in
  let w11 = wr(w10, 11, 80) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 99) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 102) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 103) in
  let w19 = wr(w18, 19, 10) in
  let w20 = wr(w19, 20, 117) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 108) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 61) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 108) in
  let w28 = wr(w27, 28, 100) in
  let w29 = wr(w28, 29, 97) in
  let w30 = wr(w29, 30, 112) in
  let w31 = wr(w30, 31, 58) in
  let w32 = wr(w31, 32, 47) in
  let w33 = wr(w32, 33, 47) in
  let w34 = wr(w33, 34, 100) in
  let w35 = wr(w34, 35, 105) in
  let w36 = wr(w35, 36, 114) in
  let w37 = wr(w36, 37, 46) in
  let w38 = wr(w37, 38, 108) in
  let w39 = wr(w38, 39, 111) in
  let w40 = wr(w39, 40, 99) in
  let w41 = wr(w40, 41, 97) in
  let w42 = wr(w41, 42, 108) in
  let w43 = wr(w42, 43, 58) in
  let w44 = wr(w43, 44, 51) in
  let w45 = wr(w44, 45, 56) in
  let w46 = wr(w45, 46, 57) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 10) in
  let w49 = wr(w48, 49, 115) in
  let w50 = wr(w49, 50, 116) in
  let w51 = wr(w50, 51, 97) in
  let w52 = wr(w51, 52, 114) in
  let w53 = wr(w52, 53, 116) in
  let w54 = wr(w53, 54, 116) in
  let w55 = wr(w54, 55, 108) in
  let w56 = wr(w55, 56, 115) in
  let w57 = wr(w56, 57, 32) in
  let w58 = wr(w57, 58, 61) in
  let w59 = wr(w58, 59, 32) in
  let w60 = wr(w59, 60, 116) in
  let w61 = wr(w60, 61, 114) in
  let w62 = wr(w61, 62, 117) in
  let w63 = wr(w62, 63, 101) in
  let w64 = wr(w63, 64, 10) in
  let res = validate_buf(w64, 65) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 13, ok);

fn test_14(s:ints) -> ints =
  let w0 = wr(s, 0, 47) in
  let w1 = wr(w0, 1, 47) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 115) in
  let w4 = wr(w3, 4, 108) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 104) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 99) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 109) in
  let w12 = wr(w11, 12, 109) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 13) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 117) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 110) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 61) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 111) in
  let w29 = wr(w28, 29, 117) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 112) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 111) in
  let w34 = wr(w33, 34, 112) in
  let w35 = wr(w34, 35, 108) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 44) in
  let w38 = wr(w37, 38, 100) in
  let w39 = wr(w38, 39, 99) in
  let w40 = wr(w39, 40, 61) in
  let w41 = wr(w40, 41, 99) in
  let w42 = wr(w41, 42, 111) in
  let w43 = wr(w42, 43, 114) in
  let w44 = wr(w43, 44, 112) in
  let w45 = wr(w44, 45, 34) in
  let w46 = wr(w45, 46, 13) in
  let w47 = wr(w46, 47, 10) in
  let w48 = wr(w47, 48, 117) in
  let w49 = wr(w48, 49, 115) in
  let w50 = wr(w49, 50, 101) in
  let w51 = wr(w50, 51, 114) in
  let w52 = wr(w51, 52, 97) in
  let w53 = wr(w52, 53, 116) in
  let w54 = wr(w53, 54, 116) in
  let w55 = wr(w54, 55, 114) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 61) in
  let w58 = wr(w57, 58, 32) in
  let w59 = wr(w58, 59, 34) in
  let w60 = wr(w59, 60, 115) in
  let w61 = wr(w60, 61, 65) in
  let w62 = wr(w61, 62, 77) in
  let w63 = wr(w62, 63, 65) in
  let w64 = wr(w63, 64, 99) in
  let w65 = wr(w64, 65, 99) in
  let w66 = wr(w65, 66, 111) in
  let w67 = wr(w66, 67, 117) in
  let w68 = wr(w67, 68, 110) in
  let w69 = wr(w68, 69, 116) in
  let w70 = wr(w69, 70, 78) in
  let w71 = wr(w70, 71, 97) in
  let w72 = wr(w71, 72, 109) in
  let w73 = wr(w72, 73, 101) in
  let w74 = wr(w73, 74, 34) in
  let w75 = wr(w74, 75, 13) in
  let w76 = wr(w75, 76, 10) in
  let res = validate_buf(w76, 77) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 14, ok);

fn test_15(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 112) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 58) in
  let w13 = wr(w12, 13, 47) in
  let w14 = wr(w13, 14, 47) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 46) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 120) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 109) in
  let w21 = wr(w20, 21, 112) in
  let w22 = wr(w21, 22, 108) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 46) in
  let w25 = wr(w24, 25, 99) in
  let w26 = wr(w25, 26, 111) in
  let w27 = wr(w26, 27, 109) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 13) in
  let w30 = wr(w29, 30, 10) in
  let w31 = wr(w30, 31, 98) in
  let w32 = wr(w31, 32, 105) in
  let w33 = wr(w32, 33, 110) in
  let w34 = wr(w33, 34, 100) in
  let w35 = wr(w34, 35, 100) in
  let w36 = wr(w35, 36, 110) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 61) in
  let w39 = wr(w38, 39, 32) in
  let w40 = wr(w39, 40, 34) in
  let w41 = wr(w40, 41, 99) in
  let w42 = wr(w41, 42, 110) in
  let w43 = wr(w42, 43, 61) in
  let w44 = wr(w43, 44, 114) in
  let w45 = wr(w44, 45, 44) in
  let w46 = wr(w45, 46, 100) in
  let w47 = wr(w46, 47, 99) in
  let w48 = wr(w47, 48, 61) in
  let w49 = wr(w48, 49, 97) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 13) in
  let w52 = wr(w51, 52, 10) in
  let w53 = wr(w52, 53, 98) in
  let w54 = wr(w53, 54, 105) in
  let w55 = wr(w54, 55, 110) in
  let w56 = wr(w55, 56, 100) in
  let w57 = wr(w56, 57, 112) in
  let w58 = wr(w57, 58, 97) in
  let w59 = wr(w58, 59, 115) in
  let w60 = wr(w59, 60, 115) in
  let w61 = wr(w60, 61, 32) in
  let w62 = wr(w61, 62, 61) in
  let w63 = wr(w62, 63, 32) in
  let w64 = wr(w63, 64, 34) in
  let w65 = wr(w64, 65, 112) in
  let w66 = wr(w65, 66, 92) in
  let w67 = wr(w66, 67, 34) in
  let w68 = wr(w67, 68, 113) in
  let w69 = wr(w68, 69, 34) in
  let w70 = wr(w69, 70, 13) in
  let w71 = wr(w70, 71, 10) in
  let res = validate_buf(w71, 72) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 15, ok);

fn test_16(s:ints) -> ints =
  let w0 = wr(s, 0, 32) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 9) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 108) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 61) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 108) in
  let w12 = wr(w11, 12, 100) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 112) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 58) in
  let w17 = wr(w16, 17, 47) in
  let w18 = wr(w17, 18, 47) in
  let w19 = wr(w18, 19, 108) in
  let w20 = wr(w19, 20, 100) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 112) in
  let w23 = wr(w22, 23, 46) in
  let w24 = wr(w23, 24, 105) in
  let w25 = wr(w24, 25, 110) in
  let w26 = wr(w25, 26, 116) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 114) in
  let w29 = wr(w28, 29, 110) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 9) in
  let w35 = wr(w34, 35, 103) in
  let w36 = wr(w35, 36, 114) in
  let w37 = wr(w36, 37, 111) in
  let w38 = wr(w37, 38, 117) in
  let w39 = wr(w38, 39, 112) in
  let w40 = wr(w39, 40, 100) in
  let w41 = wr(w40, 41, 110) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 61) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 34) in
  let w46 = wr(w45, 46, 111) in
  let w47 = wr(w46, 47, 117) in
  let w48 = wr(w47, 48, 61) in
  let w49 = wr(w48, 49, 103) in
  let w50 = wr(w49, 50, 44) in
  let w51 = wr(w50, 51, 100) in
  let w52 = wr(w51, 52, 99) in
  let w53 = wr(w52, 53, 61) in
  let w54 = wr(w53, 54, 105) in
  let w55 = wr(w54, 55, 110) in
  let w56 = wr(w55, 56, 116) in
  let w57 = wr(w56, 57, 101) in
  let w58 = wr(w57, 58, 114) in
  let w59 = wr(w58, 59, 110) in
  let w60 = wr(w59, 60, 97) in
  let w61 = wr(w60, 61, 108) in
  let w62 = wr(w61, 62, 34) in
  let w63 = wr(w62, 63, 10) in
  let res = validate_buf(w63, 64) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 16, ok);

fn test_17(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 112) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 58) in
  let w13 = wr(w12, 13, 47) in
  let w14 = wr(w13, 14, 47) in
  let w15 = wr(w14, 15, 49) in
  let w16 = wr(w15, 16, 46) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 120) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 109) in
  let w21 = wr(w20, 21, 112) in
  let w22 = wr(w21, 22, 108) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 46) in
  let w25 = wr(w24, 25, 99) in
  let w26 = wr(w25, 26, 111) in
  let w27 = wr(w26, 27, 109) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 10) in
  let w30 = wr(w29, 30, 98) in
  let w31 = wr(w30, 31, 105) in
  let w32 = wr(w31, 32, 110) in
  let w33 = wr(w32, 33, 100) in
  let w34 = wr(w33, 34, 100) in
  let w35 = wr(w34, 35, 110) in
  let w36 = wr(w35, 36, 32) in
  let w37 = wr(w36, 37, 61) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 34) in
  let w40 = wr(w39, 40, 99) in
  let w41 = wr(w40, 41, 110) in
  let w42 = wr(w41, 42, 61) in
  let w43 = wr(w42, 43, 98) in
  let w44 = wr(w43, 44, 44) in
  let w45 = wr(w44, 45, 100) in
  let w46 = wr(w45, 46, 99) in
  let w47 = wr(w46, 47, 61) in
  let w48 = wr(w47, 48, 101) in
  let w49 = wr(w48, 49, 120) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 10) in
  let w52 = wr(w51, 52, 98) in
  let w53 = wr(w52, 53, 105) in
  let w54 = wr(w53, 54, 110) in
  let w55 = wr(w54, 55, 100) in
  let w56 = wr(w55, 56, 112) in
  let w57 = wr(w56, 57, 97) in
  let w58 = wr(w57, 58, 115) in
  let w59 = wr(w58, 59, 115) in
  let w60 = wr(w59, 60, 32) in
  let w61 = wr(w60, 61, 61) in
  let w62 = wr(w61, 62, 32) in
  let w63 = wr(w62, 63, 34) in
  let w64 = wr(w63, 64, 120) in
  let w65 = wr(w64, 65, 34) in
  let w66 = wr(w65, 66, 10) in
  let w67 = wr(w66, 67, 117) in
  let w68 = wr(w67, 68, 115) in
  let w69 = wr(w68, 69, 101) in
  let w70 = wr(w69, 70, 114) in
  let w71 = wr(w70, 71, 100) in
  let w72 = wr(w71, 72, 110) in
  let w73 = wr(w72, 73, 32) in
  let w74 = wr(w73, 74, 61) in
  let w75 = wr(w74, 75, 32) in
  let w76 = wr(w75, 76, 34) in
  let w77 = wr(w76, 77, 111) in
  let w78 = wr(w77, 78, 117) in
  let w79 = wr(w78, 79, 61) in
  let w80 = wr(w79, 80, 117) in
  let w81 = wr(w80, 81, 44) in
  let w82 = wr(w81, 82, 100) in
  let w83 = wr(w82, 83, 99) in
  let w84 = wr(w83, 84, 61) in
  let w85 = wr(w84, 85, 101) in
  let w86 = wr(w85, 86, 120) in
  let w87 = wr(w86, 87, 34) in
  let w88 = wr(w87, 88, 10) in
  let w89 = wr(w88, 89, 117) in
  let w90 = wr(w89, 90, 115) in
  let w91 = wr(w90, 91, 101) in
  let w92 = wr(w91, 92, 114) in
  let w93 = wr(w92, 93, 97) in
  let w94 = wr(w93, 94, 116) in
  let w95 = wr(w94, 95, 116) in
  let w96 = wr(w95, 96, 114) in
  let w97 = wr(w96, 97, 32) in
  let w98 = wr(w97, 98, 61) in
  let w99 = wr(w98, 99, 32) in
  let w100 = wr(w99, 100, 34) in
  let w101 = wr(w100, 101, 117) in
  let w102 = wr(w101, 102, 105) in
  let w103 = wr(w102, 103, 100) in
  let w104 = wr(w103, 104, 34) in
  let w105 = wr(w104, 105, 10) in
  let w106 = wr(w105, 106, 103) in
  let w107 = wr(w106, 107, 114) in
  let w108 = wr(w107, 108, 111) in
  let w109 = wr(w108, 109, 117) in
  let w110 = wr(w109, 110, 112) in
  let w111 = wr(w110, 111, 100) in
  let w112 = wr(w111, 112, 110) in
  let w113 = wr(w112, 113, 32) in
  let w114 = wr(w113, 114, 61) in
  let w115 = wr(w114, 115, 32) in
  let w116 = wr(w115, 116, 34) in
  let w117 = wr(w116, 117, 111) in
  let w118 = wr(w117, 118, 117) in
  let w119 = wr(w118, 119, 61) in
  let w120 = wr(w119, 120, 103) in
  let w121 = wr(w120, 121, 44) in
  let w122 = wr(w121, 122, 100) in
  let w123 = wr(w122, 123, 99) in
  let w124 = wr(w123, 124, 61) in
  let w125 = wr(w124, 125, 101) in
  let w126 = wr(w125, 126, 120) in
  let w127 = wr(w126, 127, 34) in
  let w128 = wr(w127, 128, 10) in
  let res = validate_buf(w128, 129) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 17, ok);

fn test_18(s:ints) -> ints =
  let w0 = wr(s, 0, 103) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 117) in
  let w4 = wr(w3, 4, 112) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 114) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 61) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 99) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 103) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 117) in
  let w21 = wr(w20, 21, 112) in
  let w22 = wr(w21, 22, 102) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 108) in
  let w25 = wr(w24, 25, 116) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 114) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 40) in
  let w33 = wr(w32, 33, 109) in
  let w34 = wr(w33, 34, 101) in
  let w35 = wr(w34, 35, 109) in
  let w36 = wr(w35, 36, 98) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 114) in
  let w39 = wr(w38, 39, 85) in
  let w40 = wr(w39, 40, 105) in
  let w41 = wr(w40, 41, 100) in
  let w42 = wr(w41, 42, 61) in
  let w43 = wr(w42, 43, 123) in
  let w44 = wr(w43, 44, 123) in
  let w45 = wr(w44, 45, 46) in
  let w46 = wr(w45, 46, 85) in
  let w47 = wr(w46, 47, 115) in
  let w48 = wr(w47, 48, 101) in
  let w49 = wr(w48, 49, 114) in
  let w50 = wr(w49, 50, 110) in
  let w51 = wr(w50, 51, 97) in
  let w52 = wr(w51, 52, 109) in
  let w53 = wr(w52, 53, 101) in
  let w54 = wr(w53, 54, 125) in
  let w55 = wr(w54, 55, 125) in
  let w56 = wr(w55, 56, 41) in
  let w57 = wr(w56, 57, 34) in
  let w58 = wr(w57, 58, 10) in
  let w59 = wr(w58, 59, 115) in
  let w60 = wr(w59, 60, 116) in
  let w61 = wr(w60, 61, 97) in
  let w62 = wr(w61, 62, 114) in
  let w63 = wr(w62, 63, 116) in
  let w64 = wr(w63, 64, 116) in
  let w65 = wr(w64, 65, 108) in
  let w66 = wr(w65, 66, 115) in
  let w67 = wr(w66, 67, 32) in
  let w68 = wr(w67, 68, 61) in
  let w69 = wr(w68, 69, 32) in
  let w70 = wr(w69, 70, 102) in
  let w71 = wr(w70, 71, 97) in
  let w72 = wr(w71, 72, 108) in
  let w73 = wr(w72, 73, 115) in
  let w74 = wr(w73, 74, 101) in
  let w75 = wr(w74, 75, 10) in
  let w76 = wr(w75, 76, 105) in
  let w77 = wr(w76, 77, 110) in
  let w78 = wr(w77, 78, 115) in
  let w79 = wr(w78, 79, 101) in
  let w80 = wr(w79, 80, 99) in
  let w81 = wr(w80, 81, 117) in
  let w82 = wr(w81, 82, 114) in
  let w83 = wr(w82, 83, 101) in
  let w84 = wr(w83, 84, 95) in
  let w85 = wr(w84, 85, 116) in
  let w86 = wr(w85, 86, 108) in
  let w87 = wr(w86, 87, 115) in
  let w88 = wr(w87, 88, 32) in
  let w89 = wr(w88, 89, 61) in
  let w90 = wr(w89, 90, 32) in
  let w91 = wr(w90, 91, 102) in
  let w92 = wr(w91, 92, 97) in
  let w93 = wr(w92, 93, 108) in
  let w94 = wr(w93, 94, 115) in
  let w95 = wr(w94, 95, 101) in
  let w96 = wr(w95, 96, 10) in
  let w97 = wr(w96, 97, 99) in
  let w98 = wr(w97, 98, 101) in
  let w99 = wr(w98, 99, 114) in
  let w100 = wr(w99, 100, 116) in
  let w101 = wr(w100, 101, 105) in
  let w102 = wr(w101, 102, 102) in
  let w103 = wr(w102, 103, 105) in
  let w104 = wr(w103, 104, 99) in
  let w105 = wr(w104, 105, 97) in
  let w106 = wr(w105, 106, 116) in
  let w107 = wr(w106, 107, 101) in
  let w108 = wr(w107, 108, 32) in
  let w109 = wr(w108, 109, 61) in
  let w110 = wr(w109, 110, 32) in
  let w111 = wr(w110, 111, 34) in
  let w112 = wr(w111, 112, 80) in
  let w113 = wr(w112, 113, 69) in
  let w114 = wr(w113, 114, 77) in
  let w115 = wr(w114, 115, 34) in
  let w116 = wr(w115, 116, 10) in
  let w117 = wr(w116, 117, 116) in
  let w118 = wr(w117, 118, 108) in
  let w119 = wr(w118, 119, 115) in
  let w120 = wr(w119, 120, 95) in
  let w121 = wr(w120, 121, 109) in
  let w122 = wr(w121, 122, 105) in
  let w123 = wr(w122, 123, 110) in
  let w124 = wr(w123, 124, 95) in
  let w125 = wr(w124, 125, 118) in
  let w126 = wr(w125, 126, 101) in
  let w127 = wr(w126, 127, 114) in
  let w128 = wr(w127, 128, 115) in
  let w129 = wr(w128, 129, 105) in
  let w130 = wr(w129, 130, 111) in
  let w131 = wr(w130, 131, 110) in
  let w132 = wr(w131, 132, 32) in
  let w133 = wr(w132, 133, 61) in
  let w134 = wr(w133, 134, 32) in
  let w135 = wr(w134, 135, 34) in
  let w136 = wr(w135, 136, 116) in
  let w137 = wr(w136, 137, 108) in
  let w138 = wr(w137, 138, 115) in
  let w139 = wr(w138, 139, 49) in
  let w140 = wr(w139, 140, 51) in
  let w141 = wr(w140, 141, 34) in
  let w142 = wr(w141, 142, 10) in
  let res = validate_buf(w142, 143) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 18, ok);

fn test_19(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 112) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 58) in
  let w13 = wr(w12, 13, 47) in
  let w14 = wr(w13, 14, 47) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 108) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 46) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 120) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 109) in
  let w23 = wr(w22, 23, 112) in
  let w24 = wr(w23, 24, 108) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 46) in
  let w27 = wr(w26, 27, 99) in
  let w28 = wr(w27, 28, 111) in
  let w29 = wr(w28, 29, 109) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 10) in
  let w32 = wr(w31, 32, 98) in
  let w33 = wr(w32, 33, 105) in
  let w34 = wr(w33, 34, 110) in
  let w35 = wr(w34, 35, 100) in
  let w36 = wr(w35, 36, 100) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 61) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 34) in
  let w42 = wr(w41, 42, 99) in
  let w43 = wr(w42, 43, 110) in
  let w44 = wr(w43, 44, 61) in
  let w45 = wr(w44, 45, 98) in
  let w46 = wr(w45, 46, 34) in
  let w47 = wr(w46, 47, 10) in
  let w48 = wr(w47, 48, 98) in
  let w49 = wr(w48, 49, 105) in
  let w50 = wr(w49, 50, 110) in
  let w51 = wr(w50, 51, 100) in
  let w52 = wr(w51, 52, 112) in
  let w53 = wr(w52, 53, 97) in
  let w54 = wr(w53, 54, 115) in
  let w55 = wr(w54, 55, 115) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 61) in
  let w58 = wr(w57, 58, 32) in
  let w59 = wr(w58, 59, 34) in
  let w60 = wr(w59, 60, 112) in
  let w61 = wr(w60, 61, 119) in
  let w62 = wr(w61, 62, 34) in
  let w63 = wr(w62, 63, 10) in
  let w64 = wr(w63, 64, 117) in
  let w65 = wr(w64, 65, 115) in
  let w66 = wr(w65, 66, 101) in
  let w67 = wr(w66, 67, 114) in
  let w68 = wr(w67, 68, 100) in
  let w69 = wr(w68, 69, 110) in
  let w70 = wr(w69, 70, 32) in
  let w71 = wr(w70, 71, 61) in
  let w72 = wr(w71, 72, 32) in
  let w73 = wr(w72, 73, 34) in
  let w74 = wr(w73, 74, 111) in
  let w75 = wr(w74, 75, 117) in
  let w76 = wr(w75, 76, 61) in
  let w77 = wr(w76, 77, 117) in
  let w78 = wr(w77, 78, 34) in
  let w79 = wr(w78, 79, 10) in
  let w80 = wr(w79, 80, 117) in
  let w81 = wr(w80, 81, 115) in
  let w82 = wr(w81, 82, 101) in
  let w83 = wr(w82, 83, 114) in
  let w84 = wr(w83, 84, 97) in
  let w85 = wr(w84, 85, 116) in
  let w86 = wr(w85, 86, 116) in
  let w87 = wr(w86, 87, 114) in
  let w88 = wr(w87, 88, 32) in
  let w89 = wr(w88, 89, 61) in
  let w90 = wr(w89, 90, 32) in
  let w91 = wr(w90, 91, 34) in
  let w92 = wr(w91, 92, 117) in
  let w93 = wr(w92, 93, 105) in
  let w94 = wr(w93, 94, 100) in
  let w95 = wr(w94, 95, 34) in
  let w96 = wr(w95, 96, 10) in
  let w97 = wr(w96, 97, 103) in
  let w98 = wr(w97, 98, 114) in
  let w99 = wr(w98, 99, 111) in
  let w100 = wr(w99, 100, 117) in
  let w101 = wr(w100, 101, 112) in
  let w102 = wr(w101, 102, 100) in
  let w103 = wr(w102, 103, 110) in
  let w104 = wr(w103, 104, 32) in
  let w105 = wr(w104, 105, 61) in
  let w106 = wr(w105, 106, 32) in
  let w107 = wr(w106, 107, 34) in
  let w108 = wr(w107, 108, 111) in
  let w109 = wr(w108, 109, 117) in
  let w110 = wr(w109, 110, 61) in
  let w111 = wr(w110, 111, 103) in
  let w112 = wr(w111, 112, 34) in
  let w113 = wr(w112, 113, 10) in
  let w114 = wr(w113, 114, 103) in
  let w115 = wr(w114, 115, 114) in
  let w116 = wr(w115, 116, 111) in
  let w117 = wr(w116, 117, 117) in
  let w118 = wr(w117, 118, 112) in
  let w119 = wr(w118, 119, 97) in
  let w120 = wr(w119, 120, 116) in
  let w121 = wr(w120, 121, 116) in
  let w122 = wr(w121, 122, 114) in
  let w123 = wr(w122, 123, 32) in
  let w124 = wr(w123, 124, 61) in
  let w125 = wr(w124, 125, 32) in
  let w126 = wr(w125, 126, 34) in
  let w127 = wr(w126, 127, 99) in
  let w128 = wr(w127, 128, 110) in
  let w129 = wr(w128, 129, 34) in
  let w130 = wr(w129, 130, 10) in
  let w131 = wr(w130, 131, 103) in
  let w132 = wr(w131, 132, 114) in
  let w133 = wr(w132, 133, 111) in
  let w134 = wr(w133, 134, 117) in
  let w135 = wr(w134, 135, 112) in
  let w136 = wr(w135, 136, 102) in
  let w137 = wr(w136, 137, 105) in
  let w138 = wr(w137, 138, 108) in
  let w139 = wr(w138, 139, 116) in
  let w140 = wr(w139, 140, 101) in
  let w141 = wr(w140, 141, 114) in
  let w142 = wr(w141, 142, 32) in
  let w143 = wr(w142, 143, 61) in
  let w144 = wr(w143, 144, 32) in
  let w145 = wr(w144, 145, 34) in
  let w146 = wr(w145, 146, 40) in
  let w147 = wr(w146, 147, 99) in
  let w148 = wr(w147, 148, 110) in
  let w149 = wr(w148, 149, 61) in
  let w150 = wr(w149, 150, 42) in
  let w151 = wr(w150, 151, 41) in
  let w152 = wr(w151, 152, 34) in
  let w153 = wr(w152, 153, 10) in
  let w154 = wr(w153, 154, 115) in
  let w155 = wr(w154, 155, 116) in
  let w156 = wr(w155, 156, 97) in
  let w157 = wr(w156, 157, 114) in
  let w158 = wr(w157, 158, 116) in
  let w159 = wr(w158, 159, 116) in
  let w160 = wr(w159, 160, 108) in
  let w161 = wr(w160, 161, 115) in
  let w162 = wr(w161, 162, 32) in
  let w163 = wr(w162, 163, 61) in
  let w164 = wr(w163, 164, 32) in
  let w165 = wr(w164, 165, 116) in
  let w166 = wr(w165, 166, 114) in
  let w167 = wr(w166, 167, 117) in
  let w168 = wr(w167, 168, 101) in
  let w169 = wr(w168, 169, 10) in
  let w170 = wr(w169, 170, 105) in
  let w171 = wr(w170, 171, 110) in
  let w172 = wr(w171, 172, 115) in
  let w173 = wr(w172, 173, 101) in
  let w174 = wr(w173, 174, 99) in
  let w175 = wr(w174, 175, 117) in
  let w176 = wr(w175, 176, 114) in
  let w177 = wr(w176, 177, 101) in
  let w178 = wr(w177, 178, 95) in
  let w179 = wr(w178, 179, 116) in
  let w180 = wr(w179, 180, 108) in
  let w181 = wr(w180, 181, 115) in
  let w182 = wr(w181, 182, 32) in
  let w183 = wr(w182, 183, 61) in
  let w184 = wr(w183, 184, 32) in
  let w185 = wr(w184, 185, 102) in
  let w186 = wr(w185, 186, 97) in
  let w187 = wr(w186, 187, 108) in
  let w188 = wr(w187, 188, 115) in
  let w189 = wr(w188, 189, 101) in
  let w190 = wr(w189, 190, 10) in
  let w191 = wr(w190, 191, 99) in
  let w192 = wr(w191, 192, 101) in
  let w193 = wr(w192, 193, 114) in
  let w194 = wr(w193, 194, 116) in
  let w195 = wr(w194, 195, 105) in
  let w196 = wr(w195, 196, 102) in
  let w197 = wr(w196, 197, 105) in
  let w198 = wr(w197, 198, 99) in
  let w199 = wr(w198, 199, 97) in
  let w200 = wr(w199, 200, 116) in
  let w201 = wr(w200, 201, 101) in
  let w202 = wr(w201, 202, 32) in
  let w203 = wr(w202, 203, 61) in
  let w204 = wr(w203, 204, 32) in
  let w205 = wr(w204, 205, 34) in
  let w206 = wr(w205, 206, 99) in
  let w207 = wr(w206, 207, 101) in
  let w208 = wr(w207, 208, 114) in
  let w209 = wr(w208, 209, 116) in
  let w210 = wr(w209, 210, 34) in
  let w211 = wr(w210, 211, 10) in
  let w212 = wr(w211, 212, 116) in
  let w213 = wr(w212, 213, 108) in
  let w214 = wr(w213, 214, 115) in
  let w215 = wr(w214, 215, 95) in
  let w216 = wr(w215, 216, 109) in
  let w217 = wr(w216, 217, 105) in
  let w218 = wr(w217, 218, 110) in
  let w219 = wr(w218, 219, 95) in
  let w220 = wr(w219, 220, 118) in
  let w221 = wr(w220, 221, 101) in
  let w222 = wr(w221, 222, 114) in
  let w223 = wr(w222, 223, 115) in
  let w224 = wr(w223, 224, 105) in
  let w225 = wr(w224, 225, 111) in
  let w226 = wr(w225, 226, 110) in
  let w227 = wr(w226, 227, 32) in
  let w228 = wr(w227, 228, 61) in
  let w229 = wr(w228, 229, 32) in
  let w230 = wr(w229, 230, 34) in
  let w231 = wr(w230, 231, 116) in
  let w232 = wr(w231, 232, 108) in
  let w233 = wr(w232, 233, 115) in
  let w234 = wr(w233, 234, 49) in
  let w235 = wr(w234, 235, 50) in
  let w236 = wr(w235, 236, 34) in
  let w237 = wr(w236, 237, 10) in
  let res = validate_buf(w237, 238) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 19, ok);

fn test_20(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 112) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 58) in
  let w13 = wr(w12, 13, 47) in
  let w14 = wr(w13, 14, 47) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 111) in
  let w17 = wr(w16, 17, 45) in
  let w18 = wr(w17, 18, 110) in
  let w19 = wr(w18, 19, 108) in
  let w20 = wr(w19, 20, 46) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 120) in
  let w23 = wr(w22, 23, 97) in
  let w24 = wr(w23, 24, 109) in
  let w25 = wr(w24, 25, 112) in
  let w26 = wr(w25, 26, 108) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 46) in
  let w29 = wr(w28, 29, 99) in
  let w30 = wr(w29, 30, 111) in
  let w31 = wr(w30, 31, 109) in
  let w32 = wr(w31, 32, 34) in
  let res = validate_buf(w32, 33) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 20, ok);

fn test_21(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 116) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 108) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 61) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 117) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 35) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 98) in
  let w22 = wr(w21, 22, 108) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 84) in
  let w26 = wr(w25, 26, 76) in
  let w27 = wr(w26, 27, 83) in
  let w28 = wr(w27, 28, 10) in
  let res = validate_buf(w28, 29) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 21, ok);

fn test_22(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 109) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 118) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 111) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 49) in
  let w23 = wr(w22, 23, 50) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 47) in
  let w27 = wr(w26, 27, 47) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 109) in
  let w30 = wr(w29, 30, 105) in
  let w31 = wr(w30, 31, 110) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 118) in
  let w34 = wr(w33, 34, 101) in
  let w35 = wr(w34, 35, 114) in
  let w36 = wr(w35, 36, 115) in
  let w37 = wr(w36, 37, 105) in
  let w38 = wr(w37, 38, 111) in
  let w39 = wr(w38, 39, 110) in
  let w40 = wr(w39, 40, 10) in
  let res = validate_buf(w40, 41) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 22, ok);

fn test_23(s:ints) -> ints =
  let w0 = wr(s, 0, 35) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 108) in
  let w5 = wr(w4, 5, 121) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 99) in
  let w8 = wr(w7, 8, 111) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 109) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 110) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 47) in
  let w17 = wr(w16, 17, 47) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 111) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 104) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 110) in
  let w25 = wr(w24, 25, 103) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 108) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 10) in
  let res = validate_buf(w31, 32) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 23, ok);

fn test_24(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 112) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 58) in
  let w13 = wr(w12, 13, 47) in
  let w14 = wr(w13, 14, 47) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 117) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 61) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 108) in
  let w26 = wr(w25, 26, 100) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 112) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 58) in
  let w31 = wr(w30, 31, 47) in
  let w32 = wr(w31, 32, 47) in
  let w33 = wr(w32, 33, 98) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 10) in
  let res = validate_buf(w35, 36) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 24, ok);

fn test_25(s:ints) -> ints =
  let w0 = wr(s, 0, 98) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 100) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 61) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 98) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 110) in
  let w19 = wr(w18, 19, 100) in
  let w20 = wr(w19, 20, 100) in
  let w21 = wr(w20, 21, 110) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 99) in
  let w27 = wr(w26, 27, 110) in
  let w28 = wr(w27, 28, 61) in
  let w29 = wr(w28, 29, 98) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 10) in
  let res = validate_buf(w31, 32) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 25, ok);

fn test_26(s:ints) -> ints =
  let w0 = wr(s, 0, 98) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 112) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 61) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 10) in
  let w15 = wr(w14, 15, 98) in
  let w16 = wr(w15, 16, 105) in
  let w17 = wr(w16, 17, 110) in
  let w18 = wr(w17, 18, 100) in
  let w19 = wr(w18, 19, 112) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 61) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 98) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 10) in
  let res = validate_buf(w29, 30) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 26, ok);

fn test_27(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 100) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 61) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 117) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 117) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 100) in
  let w21 = wr(w20, 21, 110) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 111) in
  let w27 = wr(w26, 27, 117) in
  let w28 = wr(w27, 28, 61) in
  let w29 = wr(w28, 29, 98) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 10) in
  let res = validate_buf(w31, 32) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 27, ok);

fn test_28(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 61) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 117) in
  let w13 = wr(w12, 13, 105) in
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 117) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 109) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 105) in
  let w32 = wr(w31, 32, 108) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 10) in
  let res = validate_buf(w34, 35) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 28, ok);

fn test_29(s:ints) -> ints =
  let w0 = wr(s, 0, 103) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 117) in
  let w4 = wr(w3, 4, 112) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 61) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 117) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 97) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 103) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 117) in
  let w21 = wr(w20, 21, 112) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 110) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 61) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 111) in
  let w29 = wr(w28, 29, 117) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 98) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 29, ok);

fn test_30(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 116) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 108) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 61) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 117) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 108) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 61) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 102) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 108) in
  let w30 = wr(w29, 30, 115) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 10) in
  let res = validate_buf(w32, 33) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 30, ok);

fn test_31(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 109) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 118) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 111) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 49) in
  let w23 = wr(w22, 23, 50) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 10) in
  let w26 = wr(w25, 26, 116) in
  let w27 = wr(w26, 27, 108) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 95) in
  let w30 = wr(w29, 30, 109) in
  let w31 = wr(w30, 31, 105) in
  let w32 = wr(w31, 32, 110) in
  let w33 = wr(w32, 33, 95) in
  let w34 = wr(w33, 34, 118) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 114) in
  let w37 = wr(w36, 37, 115) in
  let w38 = wr(w37, 38, 105) in
  let w39 = wr(w38, 39, 111) in
  let w40 = wr(w39, 40, 110) in
  let w41 = wr(w40, 41, 32) in
  let w42 = wr(w41, 42, 61) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 34) in
  let w45 = wr(w44, 45, 116) in
  let w46 = wr(w45, 46, 108) in
  let w47 = wr(w46, 47, 115) in
  let w48 = wr(w47, 48, 49) in
  let w49 = wr(w48, 49, 51) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 10) in
  let res = validate_buf(w51, 52) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 31, ok);

fn test_32(s:ints) -> ints =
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
  let w15 = wr(w14, 15, 118) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 10) in
  let res = validate_buf(w19, 20) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 32, ok);

fn test_33(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 99) in
  let w4 = wr(w3, 4, 111) in
  let w5 = wr(w4, 5, 118) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 110) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 117) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 10) in
  let res = validate_buf(w17, 18) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 33, ok);

fn test_34(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 123) in
  let w5 = wr(w4, 5, 10) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 61) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 98) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 125) in
  let w17 = wr(w16, 17, 10) in
  let res = validate_buf(w17, 18) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 34, ok);

fn test_35(s:ints) -> ints =
  let w0 = wr(s, 0, 108) in
  let w1 = wr(w0, 1, 100) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 117) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 108) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 108) in
  let w17 = wr(w16, 17, 100) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 112) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 58) in
  let w22 = wr(w21, 22, 47) in
  let w23 = wr(w22, 23, 47) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 10) in
  let w27 = wr(w26, 27, 125) in
  let w28 = wr(w27, 28, 10) in
  let res = validate_buf(w28, 29) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 35, ok);

fn test_36(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 117) in
  let w8 = wr(w7, 8, 110) in
  let w9 = wr(w8, 9, 99) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 10) in
  let res = validate_buf(w15, 16) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 36, ok);

fn test_37(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 97) in
  let w8 = wr(w7, 8, 34) in
  let w9 = wr(w8, 9, 13) in
  let w10 = wr(w9, 10, 98) in
  let w11 = wr(w10, 11, 97) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 99) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 10) in
  let res = validate_buf(w21, 22) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 37, ok);

fn test_38(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 97) in
  let w8 = wr(w7, 8, 0) in
  let w9 = wr(w8, 9, 98) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 10) in
  let res = validate_buf(w11, 12) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 38, ok);

fn test_39(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 97) in
  let w8 = wr(w7, 8, 7) in
  let w9 = wr(w8, 9, 98) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 10) in
  let res = validate_buf(w11, 12) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 39, ok);

fn test_40(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 97) in
  let w8 = wr(w7, 8, 127) in
  let w9 = wr(w8, 9, 98) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 10) in
  let res = validate_buf(w11, 12) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 40, ok);

fn test_41(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 10) in
  let res = validate_buf(w6, 7) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 41, ok);

fn test_42(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 61) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 97) in
  let w8 = wr(w7, 8, 34) in
  let w9 = wr(w8, 9, 10) in
  let w10 = wr(w9, 10, 125) in
  let w11 = wr(w10, 11, 10) in
  let res = validate_buf(w11, 12) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 42, ok);

fn test_43(s:ints) -> ints =
  let w0 = wr(s, 0, 103) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 117) in
  let w4 = wr(w3, 4, 112) in
  let w5 = wr(w4, 5, 102) in
  let w6 = wr(w5, 6, 105) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 103) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 111) in
  let w21 = wr(w20, 21, 117) in
  let w22 = wr(w21, 22, 112) in
  let w23 = wr(w22, 23, 102) in
  let w24 = wr(w23, 24, 105) in
  let w25 = wr(w24, 25, 108) in
  let w26 = wr(w25, 26, 116) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 114) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 98) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 10) in
  let res = validate_buf(w35, 36) in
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
  let h7 = wr(h6, 7943, 1447838800) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
