// Standalone pure-GS zero-libc HashiCorp Vault Transit secrets engine .hcl config validator
// Subsystem: selfhost-pure-gs/integrations/vault-transit-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;


fn match_item(s:ints, ks:int, kl:int) -> int =
  (kl == 7 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 114 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 110 && rd(s, ks + 4) == 115 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 116) ? 0 :
  (kl == 4 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 116 && rd(s, ks + 3) == 97) ? 1 :
  (kl == 9 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 109 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 114 && rd(s, ks + 8) == 121) ? 2 :
  (kl == 4 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 108) ? 3 :
  (kl == 3 && rd(s, ks + 0) == 107 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 121) ? 4 :
  (kl == 6 && rd(s, ks + 0) == 112 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 105 && rd(s, ks + 4) == 99 && rd(s, ks + 5) == 121) ? 5 :
  (kl == 8 && rd(s, ks + 0) == 119 && rd(s, ks + 1) == 114 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 112 && rd(s, ks + 4) == 112 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 110 && rd(s, ks + 7) == 103) ? 6 :
  (kl == 5 && rd(s, ks + 0) == 99 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 99 && rd(s, ks + 3) == 104 && rd(s, ks + 4) == 101) ? 7 :
  (kl == 4 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 121 && rd(s, ks + 2) == 112 && rd(s, ks + 3) == 101) ? 8 :
  (kl == 16 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 116 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 111 && rd(s, ks + 7) == 110 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 97 && rd(s, ks + 10) == 108 && rd(s, ks + 11) == 108 && rd(s, ks + 12) == 111 && rd(s, ks + 13) == 119 && rd(s, ks + 14) == 101 && rd(s, ks + 15) == 100) ? 9 :
  (kl == 10 && rd(s, ks + 0) == 101 && rd(s, ks + 1) == 120 && rd(s, ks + 2) == 112 && rd(s, ks + 3) == 111 && rd(s, ks + 4) == 114 && rd(s, ks + 5) == 116 && rd(s, ks + 6) == 97 && rd(s, ks + 7) == 98 && rd(s, ks + 8) == 108 && rd(s, ks + 9) == 101) ? 10 :
  (kl == 22 && rd(s, ks + 0) == 97 && rd(s, ks + 1) == 108 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 111 && rd(s, ks + 4) == 119 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 112 && rd(s, ks + 7) == 108 && rd(s, ks + 8) == 97 && rd(s, ks + 9) == 105 && rd(s, ks + 10) == 110 && rd(s, ks + 11) == 116 && rd(s, ks + 12) == 101 && rd(s, ks + 13) == 120 && rd(s, ks + 14) == 116 && rd(s, ks + 15) == 95 && rd(s, ks + 16) == 98 && rd(s, ks + 17) == 97 && rd(s, ks + 18) == 99 && rd(s, ks + 19) == 107 && rd(s, ks + 20) == 117 && rd(s, ks + 21) == 112) ? 11 :
  (kl == 7 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 114 && rd(s, ks + 3) == 105 && rd(s, ks + 4) == 118 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 100) ? 12 :
  (kl == 21 && rd(s, ks + 0) == 99 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 110 && rd(s, ks + 3) == 118 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 114 && rd(s, ks + 6) == 103 && rd(s, ks + 7) == 101 && rd(s, ks + 8) == 110 && rd(s, ks + 9) == 116 && rd(s, ks + 10) == 95 && rd(s, ks + 11) == 101 && rd(s, ks + 12) == 110 && rd(s, ks + 13) == 99 && rd(s, ks + 14) == 114 && rd(s, ks + 15) == 121 && rd(s, ks + 16) == 112 && rd(s, ks + 17) == 116 && rd(s, ks + 18) == 105 && rd(s, ks + 19) == 111 && rd(s, ks + 20) == 110) ? 13 :
  -1;

fn item_kind(iid:int) -> int =
  (iid == 0) ? 1 :
  (iid == 1) ? 1 :
  (iid == 2) ? 1 :
  (iid == 3) ? 1 :
  (iid == 4) ? 5 :
  (iid == 5) ? 5 :
  (iid == 6) ? 5 :
  (iid == 7) ? 5 :
  (iid == 8) ? 3 :
  (iid == 9) ? 3 :
  (iid == 10) ? 3 :
  (iid == 11) ? 3 :
  (iid == 12) ? 3 :
  (iid == 13) ? 3 :
  0;

fn item_slot(iid:int) -> int =
  (iid == 0) ? 0 :
  (iid == 1) ? 1 :
  (iid == 2) ? 2 :
  (iid == 3) ? 3 :
  (iid == 4) ? -1 :
  (iid == 5) ? -1 :
  (iid == 6) ? -1 :
  (iid == 7) ? -1 :
  (iid == 8) ? 4 :
  (iid == 9) ? 5 :
  (iid == 10) ? 6 :
  (iid == 11) ? 7 :
  (iid == 12) ? 8 :
  (iid == 13) ? 9 :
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
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 115) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 123) in
  let w9 = wr(w8, 9, 10) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 116) in
  let w13 = wr(w12, 13, 121) in
  let w14 = wr(w13, 14, 112) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 50) in
  let w24 = wr(w23, 24, 53) in
  let w25 = wr(w24, 25, 54) in
  let w26 = wr(w25, 26, 45) in
  let w27 = wr(w26, 27, 103) in
  let w28 = wr(w27, 28, 99) in
  let w29 = wr(w28, 29, 109) in
  let w30 = wr(w29, 30, 57) in
  let w31 = wr(w30, 31, 54) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 125) in
  let w35 = wr(w34, 35, 10) in
  let res = validate_buf(w35, 36) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 1, ok);

fn test_2(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 118) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 100) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 117) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 10) in
  let w24 = wr(w23, 24, 125) in
  let w25 = wr(w24, 25, 10) in
  let res = validate_buf(w25, 26) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 2, ok);

fn test_3(s:ints) -> ints =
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
  let w15 = wr(w14, 15, 120) in
  let w16 = wr(w15, 16, 112) in
  let w17 = wr(w16, 17, 111) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 98) in
  let w22 = wr(w21, 22, 108) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 61) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 102) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 108) in
  let w30 = wr(w29, 30, 115) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 10) in
  let w33 = wr(w32, 33, 125) in
  let w34 = wr(w33, 34, 10) in
  let res = validate_buf(w34, 35) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 3, ok);

fn test_4(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 108) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 105) in
  let w15 = wr(w14, 15, 111) in
  let w16 = wr(w15, 16, 110) in
  let w17 = wr(w16, 17, 95) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 108) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 111) in
  let w22 = wr(w21, 22, 119) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 100) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 102) in
  let w29 = wr(w28, 29, 97) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 115) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 125) in
  let w35 = wr(w34, 35, 10) in
  let res = validate_buf(w35, 36) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 4, ok);

fn test_5(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 121) in
  let w2 = wr(w1, 2, 112) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 99) in
  let w9 = wr(w8, 9, 104) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 99) in
  let w12 = wr(w11, 12, 104) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 50) in
  let w15 = wr(w14, 15, 48) in
  let w16 = wr(w15, 16, 45) in
  let w17 = wr(w16, 17, 112) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 108) in
  let w20 = wr(w19, 20, 121) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 51) in
  let w23 = wr(w22, 23, 48) in
  let w24 = wr(w23, 24, 53) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 10) in
  let res = validate_buf(w26, 27) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 5, ok);

fn test_6(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 110) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 108) in
  let w12 = wr(w11, 12, 111) in
  let w13 = wr(w12, 13, 119) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 100) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 117) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 10) in
  let res = validate_buf(w23, 24) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 6, ok);

fn test_7(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 120) in
  let w2 = wr(w1, 2, 112) in
  let w3 = wr(w2, 3, 111) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 97) in
  let w7 = wr(w6, 7, 98) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 102) in
  let w14 = wr(w13, 14, 97) in
  let w15 = wr(w14, 15, 108) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 10) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 108) in
  let w22 = wr(w21, 22, 111) in
  let w23 = wr(w22, 23, 119) in
  let w24 = wr(w23, 24, 95) in
  let w25 = wr(w24, 25, 112) in
  let w26 = wr(w25, 26, 108) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 105) in
  let w29 = wr(w28, 29, 110) in
  let w30 = wr(w29, 30, 116) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 120) in
  let w33 = wr(w32, 33, 116) in
  let w34 = wr(w33, 34, 95) in
  let w35 = wr(w34, 35, 98) in
  let w36 = wr(w35, 36, 97) in
  let w37 = wr(w36, 37, 99) in
  let w38 = wr(w37, 38, 107) in
  let w39 = wr(w38, 39, 117) in
  let w40 = wr(w39, 40, 112) in
  let w41 = wr(w40, 41, 32) in
  let w42 = wr(w41, 42, 61) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 102) in
  let w45 = wr(w44, 45, 97) in
  let w46 = wr(w45, 46, 108) in
  let w47 = wr(w46, 47, 115) in
  let w48 = wr(w47, 48, 101) in
  let w49 = wr(w48, 49, 10) in
  let w50 = wr(w49, 50, 100) in
  let w51 = wr(w50, 51, 101) in
  let w52 = wr(w51, 52, 114) in
  let w53 = wr(w52, 53, 105) in
  let w54 = wr(w53, 54, 118) in
  let w55 = wr(w54, 55, 101) in
  let w56 = wr(w55, 56, 100) in
  let w57 = wr(w56, 57, 32) in
  let w58 = wr(w57, 58, 61) in
  let w59 = wr(w58, 59, 32) in
  let w60 = wr(w59, 60, 116) in
  let w61 = wr(w60, 61, 114) in
  let w62 = wr(w61, 62, 117) in
  let w63 = wr(w62, 63, 101) in
  let w64 = wr(w63, 64, 10) in
  let w65 = wr(w64, 65, 99) in
  let w66 = wr(w65, 66, 111) in
  let w67 = wr(w66, 67, 110) in
  let w68 = wr(w67, 68, 118) in
  let w69 = wr(w68, 69, 101) in
  let w70 = wr(w69, 70, 114) in
  let w71 = wr(w70, 71, 103) in
  let w72 = wr(w71, 72, 101) in
  let w73 = wr(w72, 73, 110) in
  let w74 = wr(w73, 74, 116) in
  let w75 = wr(w74, 75, 95) in
  let w76 = wr(w75, 76, 101) in
  let w77 = wr(w76, 77, 110) in
  let w78 = wr(w77, 78, 99) in
  let w79 = wr(w78, 79, 114) in
  let w80 = wr(w79, 80, 121) in
  let w81 = wr(w80, 81, 112) in
  let w82 = wr(w81, 82, 116) in
  let w83 = wr(w82, 83, 105) in
  let w84 = wr(w83, 84, 111) in
  let w85 = wr(w84, 85, 110) in
  let w86 = wr(w85, 86, 32) in
  let w87 = wr(w86, 87, 61) in
  let w88 = wr(w87, 88, 32) in
  let w89 = wr(w88, 89, 116) in
  let w90 = wr(w89, 90, 114) in
  let w91 = wr(w90, 91, 117) in
  let w92 = wr(w91, 92, 101) in
  let w93 = wr(w92, 93, 10) in
  let res = validate_buf(w93, 94) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 7, ok);

fn test_8(s:ints) -> ints =
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 121) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 123) in
  let w5 = wr(w4, 5, 10) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 121) in
  let w10 = wr(w9, 10, 112) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 114) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 45) in
  let w20 = wr(w19, 20, 50) in
  let w21 = wr(w20, 21, 48) in
  let w22 = wr(w21, 22, 52) in
  let w23 = wr(w22, 23, 56) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 10) in
  let w26 = wr(w25, 26, 125) in
  let w27 = wr(w26, 27, 10) in
  let res = validate_buf(w27, 28) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 8, ok);

fn test_9(s:ints) -> ints =
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 121) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 34) in
  let w5 = wr(w4, 5, 107) in
  let w6 = wr(w5, 6, 49) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 123) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 121) in
  let w15 = wr(w14, 15, 112) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 50) in
  let w25 = wr(w24, 25, 53) in
  let w26 = wr(w25, 26, 54) in
  let w27 = wr(w26, 27, 45) in
  let w28 = wr(w27, 28, 103) in
  let w29 = wr(w28, 29, 99) in
  let w30 = wr(w29, 30, 109) in
  let w31 = wr(w30, 31, 57) in
  let w32 = wr(w31, 32, 54) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 10) in
  let w35 = wr(w34, 35, 125) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 107) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 121) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 34) in
  let w42 = wr(w41, 42, 107) in
  let w43 = wr(w42, 43, 50) in
  let w44 = wr(w43, 44, 34) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 123) in
  let w47 = wr(w46, 47, 10) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 32) in
  let w50 = wr(w49, 50, 116) in
  let w51 = wr(w50, 51, 121) in
  let w52 = wr(w51, 52, 112) in
  let w53 = wr(w52, 53, 101) in
  let w54 = wr(w53, 54, 32) in
  let w55 = wr(w54, 55, 61) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 34) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 100) in
  let w60 = wr(w59, 60, 50) in
  let w61 = wr(w60, 61, 53) in
  let w62 = wr(w61, 62, 53) in
  let w63 = wr(w62, 63, 49) in
  let w64 = wr(w63, 64, 57) in
  let w65 = wr(w64, 65, 34) in
  let w66 = wr(w65, 66, 10) in
  let w67 = wr(w66, 67, 125) in
  let w68 = wr(w67, 68, 10) in
  let res = validate_buf(w68, 69) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 9, ok);

fn test_10(s:ints) -> ints =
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
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 120) in
  let w18 = wr(w17, 18, 112) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 97) in
  let w23 = wr(w22, 23, 98) in
  let w24 = wr(w23, 24, 108) in
  let w25 = wr(w24, 25, 101) in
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
  let w37 = wr(w36, 37, 112) in
  let w38 = wr(w37, 38, 111) in
  let w39 = wr(w38, 39, 108) in
  let w40 = wr(w39, 40, 105) in
  let w41 = wr(w40, 41, 99) in
  let w42 = wr(w41, 42, 121) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 34) in
  let w45 = wr(w44, 45, 112) in
  let w46 = wr(w45, 46, 50) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 123) in
  let w50 = wr(w49, 50, 10) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 101) in
  let w54 = wr(w53, 54, 120) in
  let w55 = wr(w54, 55, 112) in
  let w56 = wr(w55, 56, 111) in
  let w57 = wr(w56, 57, 114) in
  let w58 = wr(w57, 58, 116) in
  let w59 = wr(w58, 59, 97) in
  let w60 = wr(w59, 60, 98) in
  let w61 = wr(w60, 61, 108) in
  let w62 = wr(w61, 62, 101) in
  let w63 = wr(w62, 63, 32) in
  let w64 = wr(w63, 64, 61) in
  let w65 = wr(w64, 65, 32) in
  let w66 = wr(w65, 66, 116) in
  let w67 = wr(w66, 67, 114) in
  let w68 = wr(w67, 68, 117) in
  let w69 = wr(w68, 69, 101) in
  let w70 = wr(w69, 70, 10) in
  let w71 = wr(w70, 71, 125) in
  let w72 = wr(w71, 72, 10) in
  let res = validate_buf(w72, 73) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 10, ok);

fn test_11(s:ints) -> ints =
  let w0 = wr(s, 0, 119) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 112) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 103) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 119) in
  let w11 = wr(w10, 11, 49) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 100) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 105) in
  let w22 = wr(w21, 22, 118) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 100) in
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
  let w35 = wr(w34, 35, 119) in
  let w36 = wr(w35, 36, 114) in
  let w37 = wr(w36, 37, 97) in
  let w38 = wr(w37, 38, 112) in
  let w39 = wr(w38, 39, 112) in
  let w40 = wr(w39, 40, 105) in
  let w41 = wr(w40, 41, 110) in
  let w42 = wr(w41, 42, 103) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 34) in
  let w45 = wr(w44, 45, 119) in
  let w46 = wr(w45, 46, 50) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 123) in
  let w50 = wr(w49, 50, 10) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 100) in
  let w54 = wr(w53, 54, 101) in
  let w55 = wr(w54, 55, 114) in
  let w56 = wr(w55, 56, 105) in
  let w57 = wr(w56, 57, 118) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 100) in
  let w60 = wr(w59, 60, 32) in
  let w61 = wr(w60, 61, 61) in
  let w62 = wr(w61, 62, 32) in
  let w63 = wr(w62, 63, 102) in
  let w64 = wr(w63, 64, 97) in
  let w65 = wr(w64, 65, 108) in
  let w66 = wr(w65, 66, 115) in
  let w67 = wr(w66, 67, 101) in
  let w68 = wr(w67, 68, 10) in
  let w69 = wr(w68, 69, 125) in
  let w70 = wr(w69, 70, 10) in
  let res = validate_buf(w70, 71) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 11, ok);

fn test_12(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 104) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 99) in
  let w8 = wr(w7, 8, 49) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 100) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 105) in
  let w21 = wr(w20, 21, 111) in
  let w22 = wr(w21, 22, 110) in
  let w23 = wr(w22, 23, 95) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 108) in
  let w26 = wr(w25, 26, 108) in
  let w27 = wr(w26, 27, 111) in
  let w28 = wr(w27, 28, 119) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 100) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 61) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 102) in
  let w35 = wr(w34, 35, 97) in
  let w36 = wr(w35, 36, 108) in
  let w37 = wr(w36, 37, 115) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 10) in
  let w40 = wr(w39, 40, 125) in
  let w41 = wr(w40, 41, 10) in
  let w42 = wr(w41, 42, 99) in
  let w43 = wr(w42, 43, 97) in
  let w44 = wr(w43, 44, 99) in
  let w45 = wr(w44, 45, 104) in
  let w46 = wr(w45, 46, 101) in
  let w47 = wr(w46, 47, 32) in
  let w48 = wr(w47, 48, 34) in
  let w49 = wr(w48, 49, 99) in
  let w50 = wr(w49, 50, 50) in
  let w51 = wr(w50, 51, 34) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 123) in
  let w54 = wr(w53, 54, 10) in
  let w55 = wr(w54, 55, 32) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 100) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 108) in
  let w60 = wr(w59, 60, 101) in
  let w61 = wr(w60, 61, 116) in
  let w62 = wr(w61, 62, 105) in
  let w63 = wr(w62, 63, 111) in
  let w64 = wr(w63, 64, 110) in
  let w65 = wr(w64, 65, 95) in
  let w66 = wr(w65, 66, 97) in
  let w67 = wr(w66, 67, 108) in
  let w68 = wr(w67, 68, 108) in
  let w69 = wr(w68, 69, 111) in
  let w70 = wr(w69, 70, 119) in
  let w71 = wr(w70, 71, 101) in
  let w72 = wr(w71, 72, 100) in
  let w73 = wr(w72, 73, 32) in
  let w74 = wr(w73, 74, 61) in
  let w75 = wr(w74, 75, 32) in
  let w76 = wr(w75, 76, 116) in
  let w77 = wr(w76, 77, 114) in
  let w78 = wr(w77, 78, 117) in
  let w79 = wr(w78, 79, 101) in
  let w80 = wr(w79, 80, 10) in
  let w81 = wr(w80, 81, 125) in
  let w82 = wr(w81, 82, 10) in
  let res = validate_buf(w82, 83) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 12, ok);

fn test_13(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 115) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 123) in
  let w9 = wr(w8, 9, 10) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 116) in
  let w13 = wr(w12, 13, 121) in
  let w14 = wr(w13, 14, 112) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 50) in
  let w24 = wr(w23, 24, 53) in
  let w25 = wr(w24, 25, 54) in
  let w26 = wr(w25, 26, 45) in
  let w27 = wr(w26, 27, 103) in
  let w28 = wr(w27, 28, 99) in
  let w29 = wr(w28, 29, 109) in
  let w30 = wr(w29, 30, 57) in
  let w31 = wr(w30, 31, 54) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 125) in
  let w35 = wr(w34, 35, 10) in
  let w36 = wr(w35, 36, 109) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 116) in
  let w39 = wr(w38, 39, 97) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 123) in
  let w42 = wr(w41, 42, 10) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 100) in
  let w46 = wr(w45, 46, 101) in
  let w47 = wr(w46, 47, 114) in
  let w48 = wr(w47, 48, 105) in
  let w49 = wr(w48, 49, 118) in
  let w50 = wr(w49, 50, 101) in
  let w51 = wr(w50, 51, 100) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 61) in
  let w54 = wr(w53, 54, 32) in
  let w55 = wr(w54, 55, 116) in
  let w56 = wr(w55, 56, 114) in
  let w57 = wr(w56, 57, 117) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 10) in
  let w60 = wr(w59, 60, 125) in
  let w61 = wr(w60, 61, 10) in
  let w62 = wr(w61, 62, 116) in
  let w63 = wr(w62, 63, 101) in
  let w64 = wr(w63, 64, 108) in
  let w65 = wr(w64, 65, 101) in
  let w66 = wr(w65, 66, 109) in
  let w67 = wr(w66, 67, 101) in
  let w68 = wr(w67, 68, 116) in
  let w69 = wr(w68, 69, 114) in
  let w70 = wr(w69, 70, 121) in
  let w71 = wr(w70, 71, 32) in
  let w72 = wr(w71, 72, 123) in
  let w73 = wr(w72, 73, 10) in
  let w74 = wr(w73, 74, 32) in
  let w75 = wr(w74, 75, 32) in
  let w76 = wr(w75, 76, 101) in
  let w77 = wr(w76, 77, 120) in
  let w78 = wr(w77, 78, 112) in
  let w79 = wr(w78, 79, 111) in
  let w80 = wr(w79, 80, 114) in
  let w81 = wr(w80, 81, 116) in
  let w82 = wr(w81, 82, 97) in
  let w83 = wr(w82, 83, 98) in
  let w84 = wr(w83, 84, 108) in
  let w85 = wr(w84, 85, 101) in
  let w86 = wr(w85, 86, 32) in
  let w87 = wr(w86, 87, 61) in
  let w88 = wr(w87, 88, 32) in
  let w89 = wr(w88, 89, 102) in
  let w90 = wr(w89, 90, 97) in
  let w91 = wr(w90, 91, 108) in
  let w92 = wr(w91, 92, 115) in
  let w93 = wr(w92, 93, 101) in
  let w94 = wr(w93, 94, 10) in
  let w95 = wr(w94, 95, 125) in
  let w96 = wr(w95, 96, 10) in
  let w97 = wr(w96, 97, 115) in
  let w98 = wr(w97, 98, 101) in
  let w99 = wr(w98, 99, 97) in
  let w100 = wr(w99, 100, 108) in
  let w101 = wr(w100, 101, 32) in
  let w102 = wr(w101, 102, 123) in
  let w103 = wr(w102, 103, 10) in
  let w104 = wr(w103, 104, 32) in
  let w105 = wr(w104, 105, 32) in
  let w106 = wr(w105, 106, 97) in
  let w107 = wr(w106, 107, 108) in
  let w108 = wr(w107, 108, 108) in
  let w109 = wr(w108, 109, 111) in
  let w110 = wr(w109, 110, 119) in
  let w111 = wr(w110, 111, 95) in
  let w112 = wr(w111, 112, 112) in
  let w113 = wr(w112, 113, 108) in
  let w114 = wr(w113, 114, 97) in
  let w115 = wr(w114, 115, 105) in
  let w116 = wr(w115, 116, 110) in
  let w117 = wr(w116, 117, 116) in
  let w118 = wr(w117, 118, 101) in
  let w119 = wr(w118, 119, 120) in
  let w120 = wr(w119, 120, 116) in
  let w121 = wr(w120, 121, 95) in
  let w122 = wr(w121, 122, 98) in
  let w123 = wr(w122, 123, 97) in
  let w124 = wr(w123, 124, 99) in
  let w125 = wr(w124, 125, 107) in
  let w126 = wr(w125, 126, 117) in
  let w127 = wr(w126, 127, 112) in
  let w128 = wr(w127, 128, 32) in
  let w129 = wr(w128, 129, 61) in
  let w130 = wr(w129, 130, 32) in
  let w131 = wr(w130, 131, 102) in
  let w132 = wr(w131, 132, 97) in
  let w133 = wr(w132, 133, 108) in
  let w134 = wr(w133, 134, 115) in
  let w135 = wr(w134, 135, 101) in
  let w136 = wr(w135, 136, 10) in
  let w137 = wr(w136, 137, 125) in
  let w138 = wr(w137, 138, 10) in
  let res = validate_buf(w138, 139) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 13, ok);

fn test_14(s:ints) -> ints =
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 121) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 34) in
  let w5 = wr(w4, 5, 107) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 123) in
  let w9 = wr(w8, 9, 125) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 112) in
  let w12 = wr(w11, 12, 111) in
  let w13 = wr(w12, 13, 108) in
  let w14 = wr(w13, 14, 105) in
  let w15 = wr(w14, 15, 99) in
  let w16 = wr(w15, 16, 121) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 123) in
  let w19 = wr(w18, 19, 125) in
  let w20 = wr(w19, 20, 10) in
  let w21 = wr(w20, 21, 119) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 97) in
  let w24 = wr(w23, 24, 112) in
  let w25 = wr(w24, 25, 112) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 110) in
  let w28 = wr(w27, 28, 103) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 119) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 123) in
  let w35 = wr(w34, 35, 125) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 99) in
  let w38 = wr(w37, 38, 97) in
  let w39 = wr(w38, 39, 99) in
  let w40 = wr(w39, 40, 104) in
  let w41 = wr(w40, 41, 101) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 34) in
  let w44 = wr(w43, 44, 99) in
  let w45 = wr(w44, 45, 34) in
  let w46 = wr(w45, 46, 32) in
  let w47 = wr(w46, 47, 123) in
  let w48 = wr(w47, 48, 125) in
  let w49 = wr(w48, 49, 10) in
  let res = validate_buf(w49, 50) in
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
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 121) in
  let w16 = wr(w15, 16, 112) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 61) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 100) in
  let w24 = wr(w23, 24, 50) in
  let w25 = wr(w24, 25, 53) in
  let w26 = wr(w25, 26, 53) in
  let w27 = wr(w26, 27, 49) in
  let w28 = wr(w27, 28, 57) in
  let w29 = wr(w28, 29, 34) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 35) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 105) in
  let w34 = wr(w33, 34, 110) in
  let w35 = wr(w34, 35, 108) in
  let w36 = wr(w35, 36, 105) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 10) in
  let w40 = wr(w39, 40, 47) in
  let w41 = wr(w40, 41, 47) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 115) in
  let w44 = wr(w43, 44, 108) in
  let w45 = wr(w44, 45, 97) in
  let w46 = wr(w45, 46, 115) in
  let w47 = wr(w46, 47, 104) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 99) in
  let w50 = wr(w49, 50, 111) in
  let w51 = wr(w50, 51, 109) in
  let w52 = wr(w51, 52, 109) in
  let w53 = wr(w52, 53, 101) in
  let w54 = wr(w53, 54, 110) in
  let w55 = wr(w54, 55, 116) in
  let w56 = wr(w55, 56, 10) in
  let w57 = wr(w56, 57, 100) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 114) in
  let w60 = wr(w59, 60, 105) in
  let w61 = wr(w60, 61, 118) in
  let w62 = wr(w61, 62, 101) in
  let w63 = wr(w62, 63, 100) in
  let w64 = wr(w63, 64, 32) in
  let w65 = wr(w64, 65, 61) in
  let w66 = wr(w65, 66, 32) in
  let w67 = wr(w66, 67, 116) in
  let w68 = wr(w67, 68, 114) in
  let w69 = wr(w68, 69, 117) in
  let w70 = wr(w69, 70, 101) in
  let w71 = wr(w70, 71, 10) in
  let res = validate_buf(w71, 72) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 15, ok);

fn test_16(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 115) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 123) in
  let w9 = wr(w8, 9, 13) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 121) in
  let w15 = wr(w14, 15, 112) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 49) in
  let w25 = wr(w24, 25, 50) in
  let w26 = wr(w25, 26, 56) in
  let w27 = wr(w26, 27, 45) in
  let w28 = wr(w27, 28, 103) in
  let w29 = wr(w28, 29, 99) in
  let w30 = wr(w29, 30, 109) in
  let w31 = wr(w30, 31, 57) in
  let w32 = wr(w31, 32, 54) in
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
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 105) in
  let w7 = wr(w6, 7, 118) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 117) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 9) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 120) in
  let w23 = wr(w22, 23, 112) in
  let w24 = wr(w23, 24, 111) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 116) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 98) in
  let w29 = wr(w28, 29, 108) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 61) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 102) in
  let w35 = wr(w34, 35, 97) in
  let w36 = wr(w35, 36, 108) in
  let w37 = wr(w36, 37, 115) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 10) in
  let res = validate_buf(w39, 40) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 17, ok);

fn test_18(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 121) in
  let w2 = wr(w1, 2, 112) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 113) in
  let w9 = wr(w8, 9, 117) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 100) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 92) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 107) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 121) in
  let w20 = wr(w19, 20, 92) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 121) in
  let w25 = wr(w24, 25, 112) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 10) in
  let res = validate_buf(w28, 29) in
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
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 121) in
  let w2 = wr(w1, 2, 112) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 99) in
  let w10 = wr(w9, 10, 100) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 45) in
  let w14 = wr(w13, 14, 112) in
  let w15 = wr(w14, 15, 50) in
  let w16 = wr(w15, 16, 53) in
  let w17 = wr(w16, 17, 54) in
  let w18 = wr(w17, 18, 34) in
  let res = validate_buf(w18, 19) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 20, ok);

fn test_21(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 121) in
  let w2 = wr(w1, 2, 112) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 50) in
  let w12 = wr(w11, 12, 53) in
  let w13 = wr(w12, 13, 54) in
  let w14 = wr(w13, 14, 45) in
  let w15 = wr(w14, 15, 103) in
  let w16 = wr(w15, 16, 99) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 57) in
  let w19 = wr(w18, 19, 54) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 10) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 108) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 116) in
  let w27 = wr(w26, 27, 105) in
  let w28 = wr(w27, 28, 111) in
  let w29 = wr(w28, 29, 110) in
  let w30 = wr(w29, 30, 95) in
  let w31 = wr(w30, 31, 97) in
  let w32 = wr(w31, 32, 108) in
  let w33 = wr(w32, 33, 108) in
  let w34 = wr(w33, 34, 111) in
  let w35 = wr(w34, 35, 119) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 100) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 61) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 102) in
  let w42 = wr(w41, 42, 97) in
  let w43 = wr(w42, 43, 108) in
  let w44 = wr(w43, 44, 115) in
  let w45 = wr(w44, 45, 101) in
  let w46 = wr(w45, 46, 10) in
  let w47 = wr(w46, 47, 101) in
  let w48 = wr(w47, 48, 120) in
  let w49 = wr(w48, 49, 112) in
  let w50 = wr(w49, 50, 111) in
  let w51 = wr(w50, 51, 114) in
  let w52 = wr(w51, 52, 116) in
  let w53 = wr(w52, 53, 97) in
  let w54 = wr(w53, 54, 98) in
  let w55 = wr(w54, 55, 108) in
  let w56 = wr(w55, 56, 101) in
  let w57 = wr(w56, 57, 32) in
  let w58 = wr(w57, 58, 61) in
  let w59 = wr(w58, 59, 32) in
  let w60 = wr(w59, 60, 102) in
  let w61 = wr(w60, 61, 97) in
  let w62 = wr(w61, 62, 108) in
  let w63 = wr(w62, 63, 115) in
  let w64 = wr(w63, 64, 101) in
  let w65 = wr(w64, 65, 10) in
  let w66 = wr(w65, 66, 97) in
  let w67 = wr(w66, 67, 108) in
  let w68 = wr(w67, 68, 108) in
  let w69 = wr(w68, 69, 111) in
  let w70 = wr(w69, 70, 119) in
  let w71 = wr(w70, 71, 95) in
  let w72 = wr(w71, 72, 112) in
  let w73 = wr(w72, 73, 108) in
  let w74 = wr(w73, 74, 97) in
  let w75 = wr(w74, 75, 105) in
  let w76 = wr(w75, 76, 110) in
  let w77 = wr(w76, 77, 116) in
  let w78 = wr(w77, 78, 101) in
  let w79 = wr(w78, 79, 120) in
  let w80 = wr(w79, 80, 116) in
  let w81 = wr(w80, 81, 95) in
  let w82 = wr(w81, 82, 98) in
  let w83 = wr(w82, 83, 97) in
  let w84 = wr(w83, 84, 99) in
  let w85 = wr(w84, 85, 107) in
  let w86 = wr(w85, 86, 117) in
  let w87 = wr(w86, 87, 112) in
  let w88 = wr(w87, 88, 32) in
  let w89 = wr(w88, 89, 61) in
  let w90 = wr(w89, 90, 32) in
  let w91 = wr(w90, 91, 102) in
  let w92 = wr(w91, 92, 97) in
  let w93 = wr(w92, 93, 108) in
  let w94 = wr(w93, 94, 115) in
  let w95 = wr(w94, 95, 101) in
  let w96 = wr(w95, 96, 10) in
  let w97 = wr(w96, 97, 100) in
  let w98 = wr(w97, 98, 101) in
  let w99 = wr(w98, 99, 114) in
  let w100 = wr(w99, 100, 105) in
  let w101 = wr(w100, 101, 118) in
  let w102 = wr(w101, 102, 101) in
  let w103 = wr(w102, 103, 100) in
  let w104 = wr(w103, 104, 32) in
  let w105 = wr(w104, 105, 61) in
  let w106 = wr(w105, 106, 32) in
  let w107 = wr(w106, 107, 116) in
  let w108 = wr(w107, 108, 114) in
  let w109 = wr(w108, 109, 117) in
  let w110 = wr(w109, 110, 101) in
  let w111 = wr(w110, 111, 10) in
  let w112 = wr(w111, 112, 99) in
  let w113 = wr(w112, 113, 111) in
  let w114 = wr(w113, 114, 110) in
  let w115 = wr(w114, 115, 118) in
  let w116 = wr(w115, 116, 101) in
  let w117 = wr(w116, 117, 114) in
  let w118 = wr(w117, 118, 103) in
  let w119 = wr(w118, 119, 101) in
  let w120 = wr(w119, 120, 110) in
  let w121 = wr(w120, 121, 116) in
  let w122 = wr(w121, 122, 95) in
  let w123 = wr(w122, 123, 101) in
  let w124 = wr(w123, 124, 110) in
  let w125 = wr(w124, 125, 99) in
  let w126 = wr(w125, 126, 114) in
  let w127 = wr(w126, 127, 121) in
  let w128 = wr(w127, 128, 112) in
  let w129 = wr(w128, 129, 116) in
  let w130 = wr(w129, 130, 105) in
  let w131 = wr(w130, 131, 111) in
  let w132 = wr(w131, 132, 110) in
  let w133 = wr(w132, 133, 32) in
  let w134 = wr(w133, 134, 61) in
  let w135 = wr(w134, 135, 32) in
  let w136 = wr(w135, 136, 116) in
  let w137 = wr(w136, 137, 114) in
  let w138 = wr(w137, 138, 117) in
  let w139 = wr(w138, 139, 101) in
  let w140 = wr(w139, 140, 10) in
  let res = validate_buf(w140, 141) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 21, ok);

fn test_22(s:ints) -> ints =
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 121) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 34) in
  let w5 = wr(w4, 5, 112) in
  let w6 = wr(w5, 6, 97) in
  let w7 = wr(w6, 7, 121) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 123) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 35) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 110) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 100) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 99) in
  let w29 = wr(w28, 29, 111) in
  let w30 = wr(w29, 30, 109) in
  let w31 = wr(w30, 31, 109) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 110) in
  let w34 = wr(w33, 34, 116) in
  let w35 = wr(w34, 35, 10) in
  let w36 = wr(w35, 36, 32) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 99) in
  let w39 = wr(w38, 39, 111) in
  let w40 = wr(w39, 40, 110) in
  let w41 = wr(w40, 41, 118) in
  let w42 = wr(w41, 42, 101) in
  let w43 = wr(w42, 43, 114) in
  let w44 = wr(w43, 44, 103) in
  let w45 = wr(w44, 45, 101) in
  let w46 = wr(w45, 46, 110) in
  let w47 = wr(w46, 47, 116) in
  let w48 = wr(w47, 48, 95) in
  let w49 = wr(w48, 49, 101) in
  let w50 = wr(w49, 50, 110) in
  let w51 = wr(w50, 51, 99) in
  let w52 = wr(w51, 52, 114) in
  let w53 = wr(w52, 53, 121) in
  let w54 = wr(w53, 54, 112) in
  let w55 = wr(w54, 55, 116) in
  let w56 = wr(w55, 56, 105) in
  let w57 = wr(w56, 57, 111) in
  let w58 = wr(w57, 58, 110) in
  let w59 = wr(w58, 59, 32) in
  let w60 = wr(w59, 60, 61) in
  let w61 = wr(w60, 61, 32) in
  let w62 = wr(w61, 62, 116) in
  let w63 = wr(w62, 63, 114) in
  let w64 = wr(w63, 64, 117) in
  let w65 = wr(w64, 65, 101) in
  let w66 = wr(w65, 66, 10) in
  let w67 = wr(w66, 67, 125) in
  let w68 = wr(w67, 68, 10) in
  let res = validate_buf(w68, 69) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 22, ok);

fn test_23(s:ints) -> ints =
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
  let w11 = wr(w10, 11, 97) in
  let w12 = wr(w11, 12, 108) in
  let w13 = wr(w12, 13, 108) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 119) in
  let w16 = wr(w15, 16, 95) in
  let w17 = wr(w16, 17, 112) in
  let w18 = wr(w17, 18, 108) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 105) in
  let w21 = wr(w20, 21, 110) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 120) in
  let w25 = wr(w24, 25, 116) in
  let w26 = wr(w25, 26, 95) in
  let w27 = wr(w26, 27, 98) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 99) in
  let w30 = wr(w29, 30, 107) in
  let w31 = wr(w30, 31, 117) in
  let w32 = wr(w31, 32, 112) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 61) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 102) in
  let w37 = wr(w36, 37, 97) in
  let w38 = wr(w37, 38, 108) in
  let w39 = wr(w38, 39, 115) in
  let w40 = wr(w39, 40, 101) in
  let w41 = wr(w40, 41, 10) in
  let w42 = wr(w41, 42, 125) in
  let w43 = wr(w42, 43, 10) in
  let res = validate_buf(w43, 44) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 23, ok);

fn test_24(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 104) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 123) in
  let w7 = wr(w6, 7, 10) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 120) in
  let w12 = wr(w11, 12, 112) in
  let w13 = wr(w12, 13, 111) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 98) in
  let w18 = wr(w17, 18, 108) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 102) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 108) in
  let w26 = wr(w25, 26, 115) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 10) in
  let w29 = wr(w28, 29, 125) in
  let w30 = wr(w29, 30, 10) in
  let res = validate_buf(w30, 31) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 24, ok);

fn test_25(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 115) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 123) in
  let w9 = wr(w8, 9, 125) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 105) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 123) in
  let w20 = wr(w19, 20, 125) in
  let w21 = wr(w20, 21, 10) in
  let res = validate_buf(w21, 22) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 25, ok);

fn test_26(s:ints) -> ints =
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
  record_test(res, 26, ok);

fn test_27(s:ints) -> ints =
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
  record_test(res, 27, ok);

fn test_28(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 125) in
  let w7 = wr(w6, 7, 10) in
  let w8 = wr(w7, 8, 115) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 108) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 123) in
  let w14 = wr(w13, 14, 125) in
  let w15 = wr(w14, 15, 10) in
  let res = validate_buf(w15, 16) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 28, ok);

fn test_29(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 121) in
  let w2 = wr(w1, 2, 112) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 121) in
  let w13 = wr(w12, 13, 112) in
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
  record_test(res, 29, ok);

fn test_30(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 110) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 108) in
  let w12 = wr(w11, 12, 111) in
  let w13 = wr(w12, 13, 119) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 100) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 117) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 10) in
  let w24 = wr(w23, 24, 100) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 108) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 105) in
  let w30 = wr(w29, 30, 111) in
  let w31 = wr(w30, 31, 110) in
  let w32 = wr(w31, 32, 95) in
  let w33 = wr(w32, 33, 97) in
  let w34 = wr(w33, 34, 108) in
  let w35 = wr(w34, 35, 108) in
  let w36 = wr(w35, 36, 111) in
  let w37 = wr(w36, 37, 119) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 100) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 61) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 102) in
  let w44 = wr(w43, 44, 97) in
  let w45 = wr(w44, 45, 108) in
  let w46 = wr(w45, 46, 115) in
  let w47 = wr(w46, 47, 101) in
  let w48 = wr(w47, 48, 10) in
  let res = validate_buf(w48, 49) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 30, ok);

fn test_31(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 120) in
  let w2 = wr(w1, 2, 112) in
  let w3 = wr(w2, 3, 111) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 97) in
  let w7 = wr(w6, 7, 98) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 117) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 120) in
  let w20 = wr(w19, 20, 112) in
  let w21 = wr(w20, 21, 111) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 98) in
  let w26 = wr(w25, 26, 108) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 102) in
  let w32 = wr(w31, 32, 97) in
  let w33 = wr(w32, 33, 108) in
  let w34 = wr(w33, 34, 115) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 10) in
  let res = validate_buf(w36, 37) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 31, ok);

fn test_32(s:ints) -> ints =
  let w0 = wr(s, 0, 97) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 111) in
  let w4 = wr(w3, 4, 119) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 112) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 105) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 120) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 95) in
  let w16 = wr(w15, 16, 98) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 99) in
  let w19 = wr(w18, 19, 107) in
  let w20 = wr(w19, 20, 117) in
  let w21 = wr(w20, 21, 112) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 116) in
  let w26 = wr(w25, 26, 114) in
  let w27 = wr(w26, 27, 117) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 10) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 108) in
  let w33 = wr(w32, 33, 111) in
  let w34 = wr(w33, 34, 119) in
  let w35 = wr(w34, 35, 95) in
  let w36 = wr(w35, 36, 112) in
  let w37 = wr(w36, 37, 108) in
  let w38 = wr(w37, 38, 97) in
  let w39 = wr(w38, 39, 105) in
  let w40 = wr(w39, 40, 110) in
  let w41 = wr(w40, 41, 116) in
  let w42 = wr(w41, 42, 101) in
  let w43 = wr(w42, 43, 120) in
  let w44 = wr(w43, 44, 116) in
  let w45 = wr(w44, 45, 95) in
  let w46 = wr(w45, 46, 98) in
  let w47 = wr(w46, 47, 97) in
  let w48 = wr(w47, 48, 99) in
  let w49 = wr(w48, 49, 107) in
  let w50 = wr(w49, 50, 117) in
  let w51 = wr(w50, 51, 112) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 61) in
  let w54 = wr(w53, 54, 32) in
  let w55 = wr(w54, 55, 102) in
  let w56 = wr(w55, 56, 97) in
  let w57 = wr(w56, 57, 108) in
  let w58 = wr(w57, 58, 115) in
  let w59 = wr(w58, 59, 101) in
  let w60 = wr(w59, 60, 10) in
  let res = validate_buf(w60, 61) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 32, ok);

fn test_33(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 105) in
  let w4 = wr(w3, 4, 118) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 100) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 61) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 117) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 10) in
  let w15 = wr(w14, 15, 100) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 114) in
  let w18 = wr(w17, 18, 105) in
  let w19 = wr(w18, 19, 118) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 100) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 102) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 108) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 10) in
  let res = validate_buf(w30, 31) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 33, ok);

fn test_34(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 103) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 110) in
  let w9 = wr(w8, 9, 116) in
  let w10 = wr(w9, 10, 95) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 110) in
  let w13 = wr(w12, 13, 99) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 121) in
  let w16 = wr(w15, 16, 112) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 105) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 110) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 61) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 117) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 10) in
  let w29 = wr(w28, 29, 99) in
  let w30 = wr(w29, 30, 111) in
  let w31 = wr(w30, 31, 110) in
  let w32 = wr(w31, 32, 118) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 114) in
  let w35 = wr(w34, 35, 103) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 116) in
  let w39 = wr(w38, 39, 95) in
  let w40 = wr(w39, 40, 101) in
  let w41 = wr(w40, 41, 110) in
  let w42 = wr(w41, 42, 99) in
  let w43 = wr(w42, 43, 114) in
  let w44 = wr(w43, 44, 121) in
  let w45 = wr(w44, 45, 112) in
  let w46 = wr(w45, 46, 116) in
  let w47 = wr(w46, 47, 105) in
  let w48 = wr(w47, 48, 111) in
  let w49 = wr(w48, 49, 110) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 61) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 102) in
  let w54 = wr(w53, 54, 97) in
  let w55 = wr(w54, 55, 108) in
  let w56 = wr(w55, 56, 115) in
  let w57 = wr(w56, 57, 101) in
  let w58 = wr(w57, 58, 10) in
  let res = validate_buf(w58, 59) in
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
  record_test(res, 35, ok);

fn test_36(s:ints) -> ints =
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
  record_test(res, 36, ok);

fn test_37(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 115) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 34) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 98) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 108) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 100) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 123) in
  let w19 = wr(w18, 19, 125) in
  let w20 = wr(w19, 20, 10) in
  let res = validate_buf(w20, 21) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 37, ok);

fn test_38(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 118) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 100) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 117) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 10) in
  let res = validate_buf(w23, 24) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 38, ok);

fn test_39(s:ints) -> ints =
  let w0 = wr(s, 0, 125) in
  let w1 = wr(w0, 1, 10) in
  let res = validate_buf(w1, 2) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 39, ok);

fn test_40(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 121) in
  let w2 = wr(w1, 2, 112) in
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
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 121) in
  let w2 = wr(w1, 2, 112) in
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
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 121) in
  let w2 = wr(w1, 2, 112) in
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
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 121) in
  let w2 = wr(w1, 2, 112) in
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
  let h7 = wr(h6, 7943, 1448366670) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
