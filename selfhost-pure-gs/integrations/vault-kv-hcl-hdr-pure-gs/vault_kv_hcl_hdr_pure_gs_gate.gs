// Standalone pure-GS zero-libc HashiCorp Vault KV secrets engine .hcl config validator
// Subsystem: selfhost-pure-gs/integrations/vault-kv-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;


fn match_item(s:ints, ks:int, kl:int) -> int =
  (kl == 2 && rd(s, ks + 0) == 107 && rd(s, ks + 1) == 118) ? 0 :
  (kl == 4 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 116 && rd(s, ks + 3) == 97) ? 1 :
  (kl == 9 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 109 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 114 && rd(s, ks + 8) == 121) ? 2 :
  (kl == 7 && rd(s, ks + 0) == 111 && rd(s, ks + 1) == 112 && rd(s, ks + 2) == 116 && rd(s, ks + 3) == 105 && rd(s, ks + 4) == 111 && rd(s, ks + 5) == 110 && rd(s, ks + 6) == 115) ? 3 :
  (kl == 5 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 117 && rd(s, ks + 3) == 110 && rd(s, ks + 4) == 116) ? 4 :
  (kl == 4 && rd(s, ks + 0) == 112 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 116 && rd(s, ks + 3) == 104) ? 5 :
  (kl == 6 && rd(s, ks + 0) == 112 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 105 && rd(s, ks + 4) == 99 && rd(s, ks + 5) == 121) ? 6 :
  (kl == 7 && rd(s, ks + 0) == 118 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 114 && rd(s, ks + 3) == 115 && rd(s, ks + 4) == 105 && rd(s, ks + 5) == 111 && rd(s, ks + 6) == 110) ? 7 :
  (kl == 12 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 120 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 118 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 114 && rd(s, ks + 7) == 115 && rd(s, ks + 8) == 105 && rd(s, ks + 9) == 111 && rd(s, ks + 10) == 110 && rd(s, ks + 11) == 115) ? 8 :
  (kl == 12 && rd(s, ks + 0) == 99 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 114 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 113 && rd(s, ks + 7) == 117 && rd(s, ks + 8) == 105 && rd(s, ks + 9) == 114 && rd(s, ks + 10) == 101 && rd(s, ks + 11) == 100) ? 9 :
  (kl == 20 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 116 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 118 && rd(s, ks + 8) == 101 && rd(s, ks + 9) == 114 && rd(s, ks + 10) == 115 && rd(s, ks + 11) == 105 && rd(s, ks + 12) == 111 && rd(s, ks + 13) == 110 && rd(s, ks + 14) == 95 && rd(s, ks + 15) == 97 && rd(s, ks + 16) == 102 && rd(s, ks + 17) == 116 && rd(s, ks + 18) == 101 && rd(s, ks + 19) == 114) ? 10 :
  (kl == 11 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 99 && rd(s, ks + 4) == 114 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 112 && rd(s, ks + 7) == 116 && rd(s, ks + 8) == 105 && rd(s, ks + 9) == 111 && rd(s, ks + 10) == 110) ? 11 :
  (kl == 17 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 102 && rd(s, ks + 3) == 97 && rd(s, ks + 4) == 117 && rd(s, ks + 5) == 108 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 108 && rd(s, ks + 9) == 101 && rd(s, ks + 10) == 97 && rd(s, ks + 11) == 115 && rd(s, ks + 12) == 101 && rd(s, ks + 13) == 95 && rd(s, ks + 14) == 116 && rd(s, ks + 15) == 116 && rd(s, ks + 16) == 108) ? 12 :
  (kl == 13 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 120 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 108 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 97 && rd(s, ks + 7) == 115 && rd(s, ks + 8) == 101 && rd(s, ks + 9) == 95 && rd(s, ks + 10) == 116 && rd(s, ks + 11) == 116 && rd(s, ks + 12) == 108) ? 13 :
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
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 118) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 123) in
  let w4 = wr(w3, 4, 10) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 109) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 120) in
  let w10 = wr(w9, 10, 95) in
  let w11 = wr(w10, 11, 118) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 114) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 105) in
  let w16 = wr(w15, 16, 111) in
  let w17 = wr(w16, 17, 110) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 61) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 49) in
  let w23 = wr(w22, 23, 48) in
  let w24 = wr(w23, 24, 10) in
  let w25 = wr(w24, 25, 125) in
  let w26 = wr(w25, 26, 10) in
  let res = validate_buf(w26, 27) in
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
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 99) in
  let w13 = wr(w12, 13, 114) in
  let w14 = wr(w13, 14, 105) in
  let w15 = wr(w14, 15, 112) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 107) in
  let w25 = wr(w24, 25, 118) in
  let w26 = wr(w25, 26, 45) in
  let w27 = wr(w26, 27, 118) in
  let w28 = wr(w27, 28, 50) in
  let w29 = wr(w28, 29, 34) in
  let w30 = wr(w29, 30, 10) in
  let w31 = wr(w30, 31, 125) in
  let w32 = wr(w31, 32, 10) in
  let res = validate_buf(w32, 33) in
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
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 102) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 117) in
  let w19 = wr(w18, 19, 108) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 108) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 95) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 116) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 61) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 49) in
  let w36 = wr(w35, 36, 104) in
  let w37 = wr(w36, 37, 34) in
  let w38 = wr(w37, 38, 10) in
  let w39 = wr(w38, 39, 125) in
  let w40 = wr(w39, 40, 10) in
  let res = validate_buf(w40, 41) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 3, ok);

fn test_4(s:ints) -> ints =
  let w0 = wr(s, 0, 111) in
  let w1 = wr(w0, 1, 112) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 105) in
  let w4 = wr(w3, 4, 111) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 123) in
  let w9 = wr(w8, 9, 10) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 99) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 95) in
  let w16 = wr(w15, 16, 114) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 113) in
  let w19 = wr(w18, 19, 117) in
  let w20 = wr(w19, 20, 105) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 100) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 61) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 114) in
  let w29 = wr(w28, 29, 117) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 10) in
  let w32 = wr(w31, 32, 125) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 4, ok);

fn test_5(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 118) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 114) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 53) in
  let w16 = wr(w15, 16, 10) in
  let res = validate_buf(w16, 17) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 5, ok);

fn test_6(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 113) in
  let w7 = wr(w6, 7, 117) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 100) in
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
  record_test(res, 6, ok);

fn test_7(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 118) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 105) in
  let w12 = wr(w11, 12, 111) in
  let w13 = wr(w12, 13, 110) in
  let w14 = wr(w13, 14, 95) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 102) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 51) in
  let w25 = wr(w24, 25, 48) in
  let w26 = wr(w25, 26, 100) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 10) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 115) in
  let w32 = wr(w31, 32, 99) in
  let w33 = wr(w32, 33, 114) in
  let w34 = wr(w33, 34, 105) in
  let w35 = wr(w34, 35, 112) in
  let w36 = wr(w35, 36, 116) in
  let w37 = wr(w36, 37, 105) in
  let w38 = wr(w37, 38, 111) in
  let w39 = wr(w38, 39, 110) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 61) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 34) in
  let w44 = wr(w43, 44, 97) in
  let w45 = wr(w44, 45, 112) in
  let w46 = wr(w45, 46, 112) in
  let w47 = wr(w46, 47, 32) in
  let w48 = wr(w47, 48, 115) in
  let w49 = wr(w48, 49, 101) in
  let w50 = wr(w49, 50, 99) in
  let w51 = wr(w50, 51, 114) in
  let w52 = wr(w51, 52, 101) in
  let w53 = wr(w52, 53, 116) in
  let w54 = wr(w53, 54, 115) in
  let w55 = wr(w54, 55, 34) in
  let w56 = wr(w55, 56, 10) in
  let w57 = wr(w56, 57, 100) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 102) in
  let w60 = wr(w59, 60, 97) in
  let w61 = wr(w60, 61, 117) in
  let w62 = wr(w61, 62, 108) in
  let w63 = wr(w62, 63, 116) in
  let w64 = wr(w63, 64, 95) in
  let w65 = wr(w64, 65, 108) in
  let w66 = wr(w65, 66, 101) in
  let w67 = wr(w66, 67, 97) in
  let w68 = wr(w67, 68, 115) in
  let w69 = wr(w68, 69, 101) in
  let w70 = wr(w69, 70, 95) in
  let w71 = wr(w70, 71, 116) in
  let w72 = wr(w71, 72, 116) in
  let w73 = wr(w72, 73, 108) in
  let w74 = wr(w73, 74, 32) in
  let w75 = wr(w74, 75, 61) in
  let w76 = wr(w75, 76, 32) in
  let w77 = wr(w76, 77, 34) in
  let w78 = wr(w77, 78, 49) in
  let w79 = wr(w78, 79, 104) in
  let w80 = wr(w79, 80, 34) in
  let w81 = wr(w80, 81, 10) in
  let w82 = wr(w81, 82, 109) in
  let w83 = wr(w82, 83, 97) in
  let w84 = wr(w83, 84, 120) in
  let w85 = wr(w84, 85, 95) in
  let w86 = wr(w85, 86, 108) in
  let w87 = wr(w86, 87, 101) in
  let w88 = wr(w87, 88, 97) in
  let w89 = wr(w88, 89, 115) in
  let w90 = wr(w89, 90, 101) in
  let w91 = wr(w90, 91, 95) in
  let w92 = wr(w91, 92, 116) in
  let w93 = wr(w92, 93, 116) in
  let w94 = wr(w93, 94, 108) in
  let w95 = wr(w94, 95, 32) in
  let w96 = wr(w95, 96, 61) in
  let w97 = wr(w96, 97, 32) in
  let w98 = wr(w97, 98, 34) in
  let w99 = wr(w98, 99, 50) in
  let w100 = wr(w99, 100, 52) in
  let w101 = wr(w100, 101, 104) in
  let w102 = wr(w101, 102, 34) in
  let w103 = wr(w102, 103, 10) in
  let res = validate_buf(w103, 104) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 7, ok);

fn test_8(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 117) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 123) in
  let w7 = wr(w6, 7, 10) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 100) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 99) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 105) in
  let w16 = wr(w15, 16, 112) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 105) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 110) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 61) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 99) in
  let w28 = wr(w27, 28, 114) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 116) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 10) in
  let w33 = wr(w32, 33, 125) in
  let w34 = wr(w33, 34, 10) in
  let res = validate_buf(w34, 35) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 8, ok);

fn test_9(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 117) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 99) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 116) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 123) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 109) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 120) in
  let w22 = wr(w21, 22, 95) in
  let w23 = wr(w22, 23, 118) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 115) in
  let w27 = wr(w26, 27, 105) in
  let w28 = wr(w27, 28, 111) in
  let w29 = wr(w28, 29, 110) in
  let w30 = wr(w29, 30, 115) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 61) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 49) in
  let w35 = wr(w34, 35, 48) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 125) in
  let w38 = wr(w37, 38, 10) in
  let w39 = wr(w38, 39, 109) in
  let w40 = wr(w39, 40, 111) in
  let w41 = wr(w40, 41, 117) in
  let w42 = wr(w41, 42, 110) in
  let w43 = wr(w42, 43, 116) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 34) in
  let w46 = wr(w45, 46, 97) in
  let w47 = wr(w46, 47, 112) in
  let w48 = wr(w47, 48, 112) in
  let w49 = wr(w48, 49, 115) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 123) in
  let w53 = wr(w52, 53, 10) in
  let w54 = wr(w53, 54, 32) in
  let w55 = wr(w54, 55, 32) in
  let w56 = wr(w55, 56, 109) in
  let w57 = wr(w56, 57, 97) in
  let w58 = wr(w57, 58, 120) in
  let w59 = wr(w58, 59, 95) in
  let w60 = wr(w59, 60, 118) in
  let w61 = wr(w60, 61, 101) in
  let w62 = wr(w61, 62, 114) in
  let w63 = wr(w62, 63, 115) in
  let w64 = wr(w63, 64, 105) in
  let w65 = wr(w64, 65, 111) in
  let w66 = wr(w65, 66, 110) in
  let w67 = wr(w66, 67, 115) in
  let w68 = wr(w67, 68, 32) in
  let w69 = wr(w68, 69, 61) in
  let w70 = wr(w69, 70, 32) in
  let w71 = wr(w70, 71, 50) in
  let w72 = wr(w71, 72, 48) in
  let w73 = wr(w72, 73, 10) in
  let w74 = wr(w73, 74, 125) in
  let w75 = wr(w74, 75, 10) in
  let res = validate_buf(w75, 76) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 9, ok);

fn test_10(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 104) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 34) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 99) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 47) in
  let w13 = wr(w12, 13, 100) in
  let w14 = wr(w13, 14, 97) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 47) in
  let w18 = wr(w17, 18, 42) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 123) in
  let w22 = wr(w21, 22, 10) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 99) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 115) in
  let w28 = wr(w27, 28, 95) in
  let w29 = wr(w28, 29, 114) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 113) in
  let w32 = wr(w31, 32, 117) in
  let w33 = wr(w32, 33, 105) in
  let w34 = wr(w33, 34, 114) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 100) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 61) in
  let w39 = wr(w38, 39, 32) in
  let w40 = wr(w39, 40, 116) in
  let w41 = wr(w40, 41, 114) in
  let w42 = wr(w41, 42, 117) in
  let w43 = wr(w42, 43, 101) in
  let w44 = wr(w43, 44, 10) in
  let w45 = wr(w44, 45, 125) in
  let w46 = wr(w45, 46, 10) in
  let w47 = wr(w46, 47, 112) in
  let w48 = wr(w47, 48, 97) in
  let w49 = wr(w48, 49, 116) in
  let w50 = wr(w49, 50, 104) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 34) in
  let w53 = wr(w52, 53, 115) in
  let w54 = wr(w53, 54, 101) in
  let w55 = wr(w54, 55, 99) in
  let w56 = wr(w55, 56, 114) in
  let w57 = wr(w56, 57, 101) in
  let w58 = wr(w57, 58, 116) in
  let w59 = wr(w58, 59, 47) in
  let w60 = wr(w59, 60, 109) in
  let w61 = wr(w60, 61, 101) in
  let w62 = wr(w61, 62, 116) in
  let w63 = wr(w62, 63, 97) in
  let w64 = wr(w63, 64, 47) in
  let w65 = wr(w64, 65, 42) in
  let w66 = wr(w65, 66, 34) in
  let w67 = wr(w66, 67, 32) in
  let w68 = wr(w67, 68, 123) in
  let w69 = wr(w68, 69, 10) in
  let w70 = wr(w69, 70, 32) in
  let w71 = wr(w70, 71, 32) in
  let w72 = wr(w71, 72, 99) in
  let w73 = wr(w72, 73, 97) in
  let w74 = wr(w73, 74, 115) in
  let w75 = wr(w74, 75, 95) in
  let w76 = wr(w75, 76, 114) in
  let w77 = wr(w76, 77, 101) in
  let w78 = wr(w77, 78, 113) in
  let w79 = wr(w78, 79, 117) in
  let w80 = wr(w79, 80, 105) in
  let w81 = wr(w80, 81, 114) in
  let w82 = wr(w81, 82, 101) in
  let w83 = wr(w82, 83, 100) in
  let w84 = wr(w83, 84, 32) in
  let w85 = wr(w84, 85, 61) in
  let w86 = wr(w85, 86, 32) in
  let w87 = wr(w86, 87, 102) in
  let w88 = wr(w87, 88, 97) in
  let w89 = wr(w88, 89, 108) in
  let w90 = wr(w89, 90, 115) in
  let w91 = wr(w90, 91, 101) in
  let w92 = wr(w91, 92, 10) in
  let w93 = wr(w92, 93, 125) in
  let w94 = wr(w93, 94, 10) in
  let res = validate_buf(w94, 95) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 10, ok);

fn test_11(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 105) in
  let w4 = wr(w3, 4, 99) in
  let w5 = wr(w4, 5, 121) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 114) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 100) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 32) in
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
  let w33 = wr(w32, 33, 114) in
  let w34 = wr(w33, 34, 111) in
  let w35 = wr(w34, 35, 34) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 125) in
  let w38 = wr(w37, 38, 10) in
  let w39 = wr(w38, 39, 112) in
  let w40 = wr(w39, 40, 111) in
  let w41 = wr(w40, 41, 108) in
  let w42 = wr(w41, 42, 105) in
  let w43 = wr(w42, 43, 99) in
  let w44 = wr(w43, 44, 121) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 34) in
  let w47 = wr(w46, 47, 119) in
  let w48 = wr(w47, 48, 114) in
  let w49 = wr(w48, 49, 105) in
  let w50 = wr(w49, 50, 116) in
  let w51 = wr(w50, 51, 101) in
  let w52 = wr(w51, 52, 34) in
  let w53 = wr(w52, 53, 32) in
  let w54 = wr(w53, 54, 123) in
  let w55 = wr(w54, 55, 10) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 32) in
  let w58 = wr(w57, 58, 100) in
  let w59 = wr(w58, 59, 101) in
  let w60 = wr(w59, 60, 115) in
  let w61 = wr(w60, 61, 99) in
  let w62 = wr(w61, 62, 114) in
  let w63 = wr(w62, 63, 105) in
  let w64 = wr(w63, 64, 112) in
  let w65 = wr(w64, 65, 116) in
  let w66 = wr(w65, 66, 105) in
  let w67 = wr(w66, 67, 111) in
  let w68 = wr(w67, 68, 110) in
  let w69 = wr(w68, 69, 32) in
  let w70 = wr(w69, 70, 61) in
  let w71 = wr(w70, 71, 32) in
  let w72 = wr(w71, 72, 34) in
  let w73 = wr(w72, 73, 114) in
  let w74 = wr(w73, 74, 119) in
  let w75 = wr(w74, 75, 34) in
  let w76 = wr(w75, 76, 10) in
  let w77 = wr(w76, 77, 125) in
  let w78 = wr(w77, 78, 10) in
  let res = validate_buf(w78, 79) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 11, ok);

fn test_12(s:ints) -> ints =
  let w0 = wr(s, 0, 118) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 115) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 111) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 34) in
  let w9 = wr(w8, 9, 118) in
  let w10 = wr(w9, 10, 49) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 123) in
  let w14 = wr(w13, 14, 10) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 120) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 118) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 114) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 111) in
  let w27 = wr(w26, 27, 110) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 49) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 125) in
  let w35 = wr(w34, 35, 10) in
  let w36 = wr(w35, 36, 118) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 114) in
  let w39 = wr(w38, 39, 115) in
  let w40 = wr(w39, 40, 105) in
  let w41 = wr(w40, 41, 111) in
  let w42 = wr(w41, 42, 110) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 34) in
  let w45 = wr(w44, 45, 118) in
  let w46 = wr(w45, 46, 50) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 123) in
  let w50 = wr(w49, 50, 10) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 109) in
  let w54 = wr(w53, 54, 97) in
  let w55 = wr(w54, 55, 120) in
  let w56 = wr(w55, 56, 95) in
  let w57 = wr(w56, 57, 118) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 114) in
  let w60 = wr(w59, 60, 115) in
  let w61 = wr(w60, 61, 105) in
  let w62 = wr(w61, 62, 111) in
  let w63 = wr(w62, 63, 110) in
  let w64 = wr(w63, 64, 115) in
  let w65 = wr(w64, 65, 32) in
  let w66 = wr(w65, 66, 61) in
  let w67 = wr(w66, 67, 32) in
  let w68 = wr(w67, 68, 49) in
  let w69 = wr(w68, 69, 48) in
  let w70 = wr(w69, 70, 10) in
  let w71 = wr(w70, 71, 125) in
  let w72 = wr(w71, 72, 10) in
  let res = validate_buf(w72, 73) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 12, ok);

fn test_13(s:ints) -> ints =
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 118) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 123) in
  let w4 = wr(w3, 4, 10) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 109) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 120) in
  let w10 = wr(w9, 10, 95) in
  let w11 = wr(w10, 11, 118) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 114) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 105) in
  let w16 = wr(w15, 16, 111) in
  let w17 = wr(w16, 17, 110) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 61) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 49) in
  let w23 = wr(w22, 23, 48) in
  let w24 = wr(w23, 24, 10) in
  let w25 = wr(w24, 25, 125) in
  let w26 = wr(w25, 26, 10) in
  let w27 = wr(w26, 27, 109) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 116) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 123) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 32) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 100) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 99) in
  let w40 = wr(w39, 40, 114) in
  let w41 = wr(w40, 41, 105) in
  let w42 = wr(w41, 42, 112) in
  let w43 = wr(w42, 43, 116) in
  let w44 = wr(w43, 44, 105) in
  let w45 = wr(w44, 45, 111) in
  let w46 = wr(w45, 46, 110) in
  let w47 = wr(w46, 47, 32) in
  let w48 = wr(w47, 48, 61) in
  let w49 = wr(w48, 49, 32) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 109) in
  let w52 = wr(w51, 52, 34) in
  let w53 = wr(w52, 53, 10) in
  let w54 = wr(w53, 54, 125) in
  let w55 = wr(w54, 55, 10) in
  let w56 = wr(w55, 56, 116) in
  let w57 = wr(w56, 57, 101) in
  let w58 = wr(w57, 58, 108) in
  let w59 = wr(w58, 59, 101) in
  let w60 = wr(w59, 60, 109) in
  let w61 = wr(w60, 61, 101) in
  let w62 = wr(w61, 62, 116) in
  let w63 = wr(w62, 63, 114) in
  let w64 = wr(w63, 64, 121) in
  let w65 = wr(w64, 65, 32) in
  let w66 = wr(w65, 66, 123) in
  let w67 = wr(w66, 67, 10) in
  let w68 = wr(w67, 68, 32) in
  let w69 = wr(w68, 69, 32) in
  let w70 = wr(w69, 70, 100) in
  let w71 = wr(w70, 71, 101) in
  let w72 = wr(w71, 72, 102) in
  let w73 = wr(w72, 73, 97) in
  let w74 = wr(w73, 74, 117) in
  let w75 = wr(w74, 75, 108) in
  let w76 = wr(w75, 76, 116) in
  let w77 = wr(w76, 77, 95) in
  let w78 = wr(w77, 78, 108) in
  let w79 = wr(w78, 79, 101) in
  let w80 = wr(w79, 80, 97) in
  let w81 = wr(w80, 81, 115) in
  let w82 = wr(w81, 82, 101) in
  let w83 = wr(w82, 83, 95) in
  let w84 = wr(w83, 84, 116) in
  let w85 = wr(w84, 85, 116) in
  let w86 = wr(w85, 86, 108) in
  let w87 = wr(w86, 87, 32) in
  let w88 = wr(w87, 88, 61) in
  let w89 = wr(w88, 89, 32) in
  let w90 = wr(w89, 90, 34) in
  let w91 = wr(w90, 91, 49) in
  let w92 = wr(w91, 92, 104) in
  let w93 = wr(w92, 93, 34) in
  let w94 = wr(w93, 94, 10) in
  let w95 = wr(w94, 95, 125) in
  let w96 = wr(w95, 96, 10) in
  let w97 = wr(w96, 97, 111) in
  let w98 = wr(w97, 98, 112) in
  let w99 = wr(w98, 99, 116) in
  let w100 = wr(w99, 100, 105) in
  let w101 = wr(w100, 101, 111) in
  let w102 = wr(w101, 102, 110) in
  let w103 = wr(w102, 103, 115) in
  let w104 = wr(w103, 104, 32) in
  let w105 = wr(w104, 105, 123) in
  let w106 = wr(w105, 106, 10) in
  let w107 = wr(w106, 107, 32) in
  let w108 = wr(w107, 108, 32) in
  let w109 = wr(w108, 109, 99) in
  let w110 = wr(w109, 110, 97) in
  let w111 = wr(w110, 111, 115) in
  let w112 = wr(w111, 112, 95) in
  let w113 = wr(w112, 113, 114) in
  let w114 = wr(w113, 114, 101) in
  let w115 = wr(w114, 115, 113) in
  let w116 = wr(w115, 116, 117) in
  let w117 = wr(w116, 117, 105) in
  let w118 = wr(w117, 118, 114) in
  let w119 = wr(w118, 119, 101) in
  let w120 = wr(w119, 120, 100) in
  let w121 = wr(w120, 121, 32) in
  let w122 = wr(w121, 122, 61) in
  let w123 = wr(w122, 123, 32) in
  let w124 = wr(w123, 124, 116) in
  let w125 = wr(w124, 125, 114) in
  let w126 = wr(w125, 126, 117) in
  let w127 = wr(w126, 127, 101) in
  let w128 = wr(w127, 128, 10) in
  let w129 = wr(w128, 129, 125) in
  let w130 = wr(w129, 130, 10) in
  let res = validate_buf(w130, 131) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 13, ok);

fn test_14(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 117) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 109) in
  let w8 = wr(w7, 8, 34) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 123) in
  let w11 = wr(w10, 11, 125) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 112) in
  let w14 = wr(w13, 14, 97) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 104) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 123) in
  let w19 = wr(w18, 19, 125) in
  let w20 = wr(w19, 20, 10) in
  let w21 = wr(w20, 21, 112) in
  let w22 = wr(w21, 22, 111) in
  let w23 = wr(w22, 23, 108) in
  let w24 = wr(w23, 24, 105) in
  let w25 = wr(w24, 25, 99) in
  let w26 = wr(w25, 26, 121) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 112) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 123) in
  let w33 = wr(w32, 33, 125) in
  let w34 = wr(w33, 34, 10) in
  let w35 = wr(w34, 35, 118) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 114) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 105) in
  let w40 = wr(w39, 40, 111) in
  let w41 = wr(w40, 41, 110) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 34) in
  let w44 = wr(w43, 44, 118) in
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
  let w14 = wr(w13, 14, 109) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 120) in
  let w17 = wr(w16, 17, 95) in
  let w18 = wr(w17, 18, 118) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 111) in
  let w24 = wr(w23, 24, 110) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 61) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 49) in
  let w30 = wr(w29, 30, 48) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 35) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 105) in
  let w35 = wr(w34, 35, 110) in
  let w36 = wr(w35, 36, 108) in
  let w37 = wr(w36, 37, 105) in
  let w38 = wr(w37, 38, 110) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 10) in
  let w41 = wr(w40, 41, 47) in
  let w42 = wr(w41, 42, 47) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 115) in
  let w45 = wr(w44, 45, 108) in
  let w46 = wr(w45, 46, 97) in
  let w47 = wr(w46, 47, 115) in
  let w48 = wr(w47, 48, 104) in
  let w49 = wr(w48, 49, 32) in
  let w50 = wr(w49, 50, 99) in
  let w51 = wr(w50, 51, 111) in
  let w52 = wr(w51, 52, 109) in
  let w53 = wr(w52, 53, 109) in
  let w54 = wr(w53, 54, 101) in
  let w55 = wr(w54, 55, 110) in
  let w56 = wr(w55, 56, 116) in
  let w57 = wr(w56, 57, 10) in
  let w58 = wr(w57, 58, 99) in
  let w59 = wr(w58, 59, 97) in
  let w60 = wr(w59, 60, 115) in
  let w61 = wr(w60, 61, 95) in
  let w62 = wr(w61, 62, 114) in
  let w63 = wr(w62, 63, 101) in
  let w64 = wr(w63, 64, 113) in
  let w65 = wr(w64, 65, 117) in
  let w66 = wr(w65, 66, 105) in
  let w67 = wr(w66, 67, 114) in
  let w68 = wr(w67, 68, 101) in
  let w69 = wr(w68, 69, 100) in
  let w70 = wr(w69, 70, 32) in
  let w71 = wr(w70, 71, 61) in
  let w72 = wr(w71, 72, 32) in
  let w73 = wr(w72, 73, 116) in
  let w74 = wr(w73, 74, 114) in
  let w75 = wr(w74, 75, 117) in
  let w76 = wr(w75, 76, 101) in
  let w77 = wr(w76, 77, 10) in
  let res = validate_buf(w77, 78) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 15, ok);

fn test_16(s:ints) -> ints =
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 118) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 123) in
  let w4 = wr(w3, 4, 13) in
  let w5 = wr(w4, 5, 10) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 120) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 118) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 105) in
  let w17 = wr(w16, 17, 111) in
  let w18 = wr(w17, 18, 110) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 53) in
  let w24 = wr(w23, 24, 13) in
  let w25 = wr(w24, 25, 10) in
  let w26 = wr(w25, 26, 125) in
  let w27 = wr(w26, 27, 13) in
  let w28 = wr(w27, 28, 10) in
  let res = validate_buf(w28, 29) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 16, ok);

fn test_17(s:ints) -> ints =
  let w0 = wr(s, 0, 9) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 115) in
  let w6 = wr(w5, 6, 99) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 112) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 105) in
  let w12 = wr(w11, 12, 111) in
  let w13 = wr(w12, 13, 110) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 105) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 100) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 110) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 100) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 10) in
  let w28 = wr(w27, 28, 9) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 109) in
  let w32 = wr(w31, 32, 97) in
  let w33 = wr(w32, 33, 120) in
  let w34 = wr(w33, 34, 95) in
  let w35 = wr(w34, 35, 108) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 97) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 95) in
  let w41 = wr(w40, 41, 116) in
  let w42 = wr(w41, 42, 116) in
  let w43 = wr(w42, 43, 108) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 61) in
  let w46 = wr(w45, 46, 32) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 49) in
  let w49 = wr(w48, 49, 50) in
  let w50 = wr(w49, 50, 104) in
  let w51 = wr(w50, 51, 34) in
  let w52 = wr(w51, 52, 10) in
  let res = validate_buf(w52, 53) in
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
  let w24 = wr(w23, 24, 107) in
  let w25 = wr(w24, 25, 118) in
  let w26 = wr(w25, 26, 92) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 110) in
  let w31 = wr(w30, 31, 103) in
  let w32 = wr(w31, 32, 105) in
  let w33 = wr(w32, 33, 110) in
  let w34 = wr(w33, 34, 101) in
  let w35 = wr(w34, 35, 34) in
  let w36 = wr(w35, 36, 10) in
  let res = validate_buf(w36, 37) in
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
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 118) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 114) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 49) in
  let w16 = wr(w15, 16, 48) in
  let res = validate_buf(w16, 17) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 20, ok);

fn test_21(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 118) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 114) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 49) in
  let w16 = wr(w15, 16, 48) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 99) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 113) in
  let w25 = wr(w24, 25, 117) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 114) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 61) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 116) in
  let w34 = wr(w33, 34, 114) in
  let w35 = wr(w34, 35, 117) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 10) in
  let w38 = wr(w37, 38, 100) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 108) in
  let w41 = wr(w40, 41, 101) in
  let w42 = wr(w41, 42, 116) in
  let w43 = wr(w42, 43, 101) in
  let w44 = wr(w43, 44, 95) in
  let w45 = wr(w44, 45, 118) in
  let w46 = wr(w45, 46, 101) in
  let w47 = wr(w46, 47, 114) in
  let w48 = wr(w47, 48, 115) in
  let w49 = wr(w48, 49, 105) in
  let w50 = wr(w49, 50, 111) in
  let w51 = wr(w50, 51, 110) in
  let w52 = wr(w51, 52, 95) in
  let w53 = wr(w52, 53, 97) in
  let w54 = wr(w53, 54, 102) in
  let w55 = wr(w54, 55, 116) in
  let w56 = wr(w55, 56, 101) in
  let w57 = wr(w56, 57, 114) in
  let w58 = wr(w57, 58, 32) in
  let w59 = wr(w58, 59, 61) in
  let w60 = wr(w59, 60, 32) in
  let w61 = wr(w60, 61, 34) in
  let w62 = wr(w61, 62, 55) in
  let w63 = wr(w62, 63, 100) in
  let w64 = wr(w63, 64, 34) in
  let w65 = wr(w64, 65, 10) in
  let w66 = wr(w65, 66, 100) in
  let w67 = wr(w66, 67, 101) in
  let w68 = wr(w67, 68, 115) in
  let w69 = wr(w68, 69, 99) in
  let w70 = wr(w69, 70, 114) in
  let w71 = wr(w70, 71, 105) in
  let w72 = wr(w71, 72, 112) in
  let w73 = wr(w72, 73, 116) in
  let w74 = wr(w73, 74, 105) in
  let w75 = wr(w74, 75, 111) in
  let w76 = wr(w75, 76, 110) in
  let w77 = wr(w76, 77, 32) in
  let w78 = wr(w77, 78, 61) in
  let w79 = wr(w78, 79, 32) in
  let w80 = wr(w79, 80, 34) in
  let w81 = wr(w80, 81, 107) in
  let w82 = wr(w81, 82, 118) in
  let w83 = wr(w82, 83, 50) in
  let w84 = wr(w83, 84, 34) in
  let w85 = wr(w84, 85, 10) in
  let w86 = wr(w85, 86, 100) in
  let w87 = wr(w86, 87, 101) in
  let w88 = wr(w87, 88, 102) in
  let w89 = wr(w88, 89, 97) in
  let w90 = wr(w89, 90, 117) in
  let w91 = wr(w90, 91, 108) in
  let w92 = wr(w91, 92, 116) in
  let w93 = wr(w92, 93, 95) in
  let w94 = wr(w93, 94, 108) in
  let w95 = wr(w94, 95, 101) in
  let w96 = wr(w95, 96, 97) in
  let w97 = wr(w96, 97, 115) in
  let w98 = wr(w97, 98, 101) in
  let w99 = wr(w98, 99, 95) in
  let w100 = wr(w99, 100, 116) in
  let w101 = wr(w100, 101, 116) in
  let w102 = wr(w101, 102, 108) in
  let w103 = wr(w102, 103, 32) in
  let w104 = wr(w103, 104, 61) in
  let w105 = wr(w104, 105, 32) in
  let w106 = wr(w105, 106, 34) in
  let w107 = wr(w106, 107, 51) in
  let w108 = wr(w107, 108, 48) in
  let w109 = wr(w108, 109, 109) in
  let w110 = wr(w109, 110, 34) in
  let w111 = wr(w110, 111, 10) in
  let w112 = wr(w111, 112, 109) in
  let w113 = wr(w112, 113, 97) in
  let w114 = wr(w113, 114, 120) in
  let w115 = wr(w114, 115, 95) in
  let w116 = wr(w115, 116, 108) in
  let w117 = wr(w116, 117, 101) in
  let w118 = wr(w117, 118, 97) in
  let w119 = wr(w118, 119, 115) in
  let w120 = wr(w119, 120, 101) in
  let w121 = wr(w120, 121, 95) in
  let w122 = wr(w121, 122, 116) in
  let w123 = wr(w122, 123, 116) in
  let w124 = wr(w123, 124, 108) in
  let w125 = wr(w124, 125, 32) in
  let w126 = wr(w125, 126, 61) in
  let w127 = wr(w126, 127, 32) in
  let w128 = wr(w127, 128, 34) in
  let w129 = wr(w128, 129, 49) in
  let w130 = wr(w129, 130, 50) in
  let w131 = wr(w130, 131, 104) in
  let w132 = wr(w131, 132, 34) in
  let w133 = wr(w132, 133, 10) in
  let res = validate_buf(w133, 134) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 21, ok);

fn test_22(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 117) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 112) in
  let w8 = wr(w7, 8, 114) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 100) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 123) in
  let w14 = wr(w13, 14, 10) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 35) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 100) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 99) in
  let w27 = wr(w26, 27, 111) in
  let w28 = wr(w27, 28, 109) in
  let w29 = wr(w28, 29, 109) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 110) in
  let w32 = wr(w31, 32, 116) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 32) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 100) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 108) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 116) in
  let w41 = wr(w40, 41, 101) in
  let w42 = wr(w41, 42, 95) in
  let w43 = wr(w42, 43, 118) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 114) in
  let w46 = wr(w45, 46, 115) in
  let w47 = wr(w46, 47, 105) in
  let w48 = wr(w47, 48, 111) in
  let w49 = wr(w48, 49, 110) in
  let w50 = wr(w49, 50, 95) in
  let w51 = wr(w50, 51, 97) in
  let w52 = wr(w51, 52, 102) in
  let w53 = wr(w52, 53, 116) in
  let w54 = wr(w53, 54, 101) in
  let w55 = wr(w54, 55, 114) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 61) in
  let w58 = wr(w57, 58, 32) in
  let w59 = wr(w58, 59, 34) in
  let w60 = wr(w59, 60, 57) in
  let w61 = wr(w60, 61, 48) in
  let w62 = wr(w61, 62, 100) in
  let w63 = wr(w62, 63, 34) in
  let w64 = wr(w63, 64, 10) in
  let w65 = wr(w64, 65, 125) in
  let w66 = wr(w65, 66, 10) in
  let res = validate_buf(w66, 67) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 22, ok);

fn test_23(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 104) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 120) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 108) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 95) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 108) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 52) in
  let w27 = wr(w26, 27, 104) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 10) in
  let w30 = wr(w29, 30, 125) in
  let w31 = wr(w30, 31, 10) in
  let res = validate_buf(w31, 32) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 23, ok);

fn test_24(s:ints) -> ints =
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
  let w11 = wr(w10, 11, 99) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 95) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 113) in
  let w18 = wr(w17, 18, 117) in
  let w19 = wr(w18, 19, 105) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 61) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 102) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 108) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 10) in
  let w32 = wr(w31, 32, 125) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 24, ok);

fn test_25(s:ints) -> ints =
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 118) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 123) in
  let w4 = wr(w3, 4, 125) in
  let w5 = wr(w4, 5, 10) in
  let w6 = wr(w5, 6, 107) in
  let w7 = wr(w6, 7, 118) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 123) in
  let w10 = wr(w9, 10, 125) in
  let w11 = wr(w10, 11, 10) in
  let res = validate_buf(w11, 12) in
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
  let w0 = wr(s, 0, 111) in
  let w1 = wr(w0, 1, 112) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 105) in
  let w4 = wr(w3, 4, 111) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 123) in
  let w9 = wr(w8, 9, 125) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 112) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 105) in
  let w15 = wr(w14, 15, 111) in
  let w16 = wr(w15, 16, 110) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 123) in
  let w20 = wr(w19, 20, 125) in
  let w21 = wr(w20, 21, 10) in
  let res = validate_buf(w21, 22) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 28, ok);

fn test_29(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 118) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 114) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 49) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 120) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 118) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 114) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 111) in
  let w27 = wr(w26, 27, 110) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 50) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 29, ok);

fn test_30(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 113) in
  let w7 = wr(w6, 7, 117) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 100) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 61) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 114) in
  let w17 = wr(w16, 17, 117) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 10) in
  let w20 = wr(w19, 20, 99) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 95) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 113) in
  let w27 = wr(w26, 27, 117) in
  let w28 = wr(w27, 28, 105) in
  let w29 = wr(w28, 29, 114) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 100) in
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
  record_test(res, 30, ok);

fn test_31(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 118) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 105) in
  let w12 = wr(w11, 12, 111) in
  let w13 = wr(w12, 13, 110) in
  let w14 = wr(w13, 14, 95) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 102) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 49) in
  let w25 = wr(w24, 25, 100) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 10) in
  let w28 = wr(w27, 28, 100) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 116) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 95) in
  let w35 = wr(w34, 35, 118) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 114) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 105) in
  let w40 = wr(w39, 40, 111) in
  let w41 = wr(w40, 41, 110) in
  let w42 = wr(w41, 42, 95) in
  let w43 = wr(w42, 43, 97) in
  let w44 = wr(w43, 44, 102) in
  let w45 = wr(w44, 45, 116) in
  let w46 = wr(w45, 46, 101) in
  let w47 = wr(w46, 47, 114) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 61) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 34) in
  let w52 = wr(w51, 52, 50) in
  let w53 = wr(w52, 53, 100) in
  let w54 = wr(w53, 54, 34) in
  let w55 = wr(w54, 55, 10) in
  let res = validate_buf(w55, 56) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 31, ok);

fn test_32(s:ints) -> ints =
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
  record_test(res, 32, ok);

fn test_33(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 102) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 108) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 95) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 108) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 104) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 10) in
  let w25 = wr(w24, 25, 100) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 102) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 117) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 116) in
  let w32 = wr(w31, 32, 95) in
  let w33 = wr(w32, 33, 108) in
  let w34 = wr(w33, 34, 101) in
  let w35 = wr(w34, 35, 97) in
  let w36 = wr(w35, 36, 115) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 95) in
  let w39 = wr(w38, 39, 116) in
  let w40 = wr(w39, 40, 116) in
  let w41 = wr(w40, 41, 108) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 61) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 34) in
  let w46 = wr(w45, 46, 50) in
  let w47 = wr(w46, 47, 104) in
  let w48 = wr(w47, 48, 34) in
  let w49 = wr(w48, 49, 10) in
  let res = validate_buf(w49, 50) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 33, ok);

fn test_34(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 108) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 97) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 108) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 61) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 49) in
  let w18 = wr(w17, 18, 50) in
  let w19 = wr(w18, 19, 104) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 10) in
  let w22 = wr(w21, 22, 109) in
  let w23 = wr(w22, 23, 97) in
  let w24 = wr(w23, 24, 120) in
  let w25 = wr(w24, 25, 95) in
  let w26 = wr(w25, 26, 108) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 95) in
  let w32 = wr(w31, 32, 116) in
  let w33 = wr(w32, 33, 116) in
  let w34 = wr(w33, 34, 108) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 61) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 34) in
  let w39 = wr(w38, 39, 50) in
  let w40 = wr(w39, 40, 52) in
  let w41 = wr(w40, 41, 104) in
  let w42 = wr(w41, 42, 34) in
  let w43 = wr(w42, 43, 10) in
  let res = validate_buf(w43, 44) in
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
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 118) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 34) in
  let w4 = wr(w3, 4, 108) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 98) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 100) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 123) in
  let w14 = wr(w13, 14, 125) in
  let w15 = wr(w14, 15, 10) in
  let res = validate_buf(w15, 16) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 37, ok);

fn test_38(s:ints) -> ints =
  let w0 = wr(s, 0, 111) in
  let w1 = wr(w0, 1, 112) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 105) in
  let w4 = wr(w3, 4, 111) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 123) in
  let w9 = wr(w8, 9, 10) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 99) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 95) in
  let w16 = wr(w15, 16, 114) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 113) in
  let w19 = wr(w18, 19, 117) in
  let w20 = wr(w19, 20, 105) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 100) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 61) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 114) in
  let w29 = wr(w28, 29, 117) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 10) in
  let res = validate_buf(w31, 32) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 38, ok);

fn test_39(s:ints) -> ints =
  let w0 = wr(s, 0, 125) in
  let w1 = wr(w0, 1, 10) in
  let res = validate_buf(w1, 2) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 39, ok);

fn test_40(s:ints) -> ints =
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
  let w15 = wr(w14, 15, 98) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 100) in
  let w18 = wr(w17, 18, 0) in
  let w19 = wr(w18, 19, 98) in
  let w20 = wr(w19, 20, 121) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 10) in
  let res = validate_buf(w24, 25) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 40, ok);

fn test_41(s:ints) -> ints =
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
  let w15 = wr(w14, 15, 98) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 100) in
  let w18 = wr(w17, 18, 127) in
  let w19 = wr(w18, 19, 100) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 108) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 10) in
  let res = validate_buf(w23, 24) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 41, ok);

fn test_42(s:ints) -> ints =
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
  let w15 = wr(w14, 15, 98) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 114) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 13) in
  let w20 = wr(w19, 20, 99) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 10) in
  let res = validate_buf(w23, 24) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 42, ok);

fn test_43(s:ints) -> ints =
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
  let w15 = wr(w14, 15, 117) in
  let w16 = wr(w15, 16, 110) in
  let w17 = wr(w16, 17, 99) in
  let w18 = wr(w17, 18, 108) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 10) in
  let res = validate_buf(w23, 24) in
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
  let h7 = wr(h6, 7943, 1447777842) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
