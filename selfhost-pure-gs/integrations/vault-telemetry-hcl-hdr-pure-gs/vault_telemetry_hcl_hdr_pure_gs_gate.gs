// Standalone pure-GS zero-libc HashiCorp Vault telemetry .hcl partial configuration validator
// Subsystem: selfhost-pure-gs/integrations/terraform-backend-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;


fn match_item(s:ints, ks:int, kl:int) -> int =
  (kl == 9 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 109 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 114 && rd(s, ks + 8) == 121) ? 0 :
  (kl == 10 && rd(s, ks + 0) == 112 && rd(s, ks + 1) == 114 && rd(s, ks + 2) == 111 && rd(s, ks + 3) == 109 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 116 && rd(s, ks + 6) == 104 && rd(s, ks + 7) == 101 && rd(s, ks + 8) == 117 && rd(s, ks + 9) == 115) ? 1 :
  (kl == 6 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 116 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 116 && rd(s, ks + 4) == 115 && rd(s, ks + 5) == 100) ? 2 :
  (kl == 9 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 103 && rd(s, ks + 3) == 115 && rd(s, ks + 4) == 116 && rd(s, ks + 5) == 97 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 115 && rd(s, ks + 8) == 100) ? 3 :
  (kl == 6 && rd(s, ks + 0) == 99 && rd(s, ks + 1) == 105 && rd(s, ks + 2) == 114 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 111 && rd(s, ks + 5) == 110) ? 4 :
  (kl == 11 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 116 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 99 && rd(s, ks + 4) == 107 && rd(s, ks + 5) == 100 && rd(s, ks + 6) == 114 && rd(s, ks + 7) == 105 && rd(s, ks + 8) == 118 && rd(s, ks + 9) == 101 && rd(s, ks + 10) == 114) ? 5 :
  (kl == 6 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 116 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 105 && rd(s, ks + 5) == 99) ? 6 :
  (kl == 6 && rd(s, ks + 0) == 102 && rd(s, ks + 1) == 105 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 116 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 114) ? 7 :
  (kl == 4 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 105 && rd(s, ks + 2) == 110 && rd(s, ks + 3) == 107) ? 8 :
  (kl == 25 && rd(s, ks + 0) == 112 && rd(s, ks + 1) == 114 && rd(s, ks + 2) == 111 && rd(s, ks + 3) == 109 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 116 && rd(s, ks + 6) == 104 && rd(s, ks + 7) == 101 && rd(s, ks + 8) == 117 && rd(s, ks + 9) == 115 && rd(s, ks + 10) == 95 && rd(s, ks + 11) == 114 && rd(s, ks + 12) == 101 && rd(s, ks + 13) == 116 && rd(s, ks + 14) == 101 && rd(s, ks + 15) == 110 && rd(s, ks + 16) == 116 && rd(s, ks + 17) == 105 && rd(s, ks + 18) == 111 && rd(s, ks + 19) == 110 && rd(s, ks + 20) == 95 && rd(s, ks + 21) == 116 && rd(s, ks + 22) == 105 && rd(s, ks + 23) == 109 && rd(s, ks + 24) == 101) ? 9 :
  (kl == 16 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 105 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 97 && rd(s, ks + 4) == 98 && rd(s, ks + 5) == 108 && rd(s, ks + 6) == 101 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 104 && rd(s, ks + 9) == 111 && rd(s, ks + 10) == 115 && rd(s, ks + 11) == 116 && rd(s, ks + 12) == 110 && rd(s, ks + 13) == 97 && rd(s, ks + 14) == 109 && rd(s, ks + 15) == 101) ? 10 :
  (kl == 21 && rd(s, ks + 0) == 101 && rd(s, ks + 1) == 110 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 98 && rd(s, ks + 4) == 108 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 104 && rd(s, ks + 8) == 111 && rd(s, ks + 9) == 115 && rd(s, ks + 10) == 116 && rd(s, ks + 11) == 110 && rd(s, ks + 12) == 97 && rd(s, ks + 13) == 109 && rd(s, ks + 14) == 101 && rd(s, ks + 15) == 95 && rd(s, ks + 16) == 108 && rd(s, ks + 17) == 97 && rd(s, ks + 18) == 98 && rd(s, ks + 19) == 101 && rd(s, ks + 20) == 108) ? 11 :
  (kl == 14 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 116 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 105 && rd(s, ks + 5) == 99 && rd(s, ks + 6) == 115 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 112 && rd(s, ks + 9) == 114 && rd(s, ks + 10) == 101 && rd(s, ks + 11) == 102 && rd(s, ks + 12) == 105 && rd(s, ks + 13) == 120) ? 12 :
  (kl == 14 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 116 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 116 && rd(s, ks + 4) == 115 && rd(s, ks + 5) == 100 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 97 && rd(s, ks + 8) == 100 && rd(s, ks + 9) == 100 && rd(s, ks + 10) == 114 && rd(s, ks + 11) == 101 && rd(s, ks + 12) == 115 && rd(s, ks + 13) == 115) ? 13 :
  (kl == 14 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 103 && rd(s, ks + 3) == 115 && rd(s, ks + 4) == 116 && rd(s, ks + 5) == 97 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 115 && rd(s, ks + 8) == 100 && rd(s, ks + 9) == 95 && rd(s, ks + 10) == 97 && rd(s, ks + 11) == 100 && rd(s, ks + 12) == 100 && rd(s, ks + 13) == 114) ? 14 :
  -1;

fn item_kind(iid:int) -> int =
  (iid == 0) ? 1 :
  (iid == 1) ? 1 :
  (iid == 2) ? 1 :
  (iid == 3) ? 1 :
  (iid == 4) ? 1 :
  (iid == 5) ? 1 :
  (iid == 6) ? 5 :
  (iid == 7) ? 5 :
  (iid == 8) ? 5 :
  (iid == 9) ? 3 :
  (iid == 10) ? 3 :
  (iid == 11) ? 3 :
  (iid == 12) ? 3 :
  (iid == 13) ? 3 :
  (iid == 14) ? 3 :
  0;

fn item_slot(iid:int) -> int =
  (iid == 0) ? 0 :
  (iid == 1) ? 1 :
  (iid == 2) ? 2 :
  (iid == 3) ? 3 :
  (iid == 4) ? 4 :
  (iid == 5) ? 5 :
  (iid == 6) ? -1 :
  (iid == 7) ? -1 :
  (iid == 8) ? -1 :
  (iid == 9) ? 6 :
  (iid == 10) ? 7 :
  (iid == 11) ? 8 :
  (iid == 12) ? 9 :
  (iid == 13) ? 10 :
  (iid == 14) ? 11 :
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
  let w15 = wr(w14, 15, 105) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 98) in
  let w19 = wr(w18, 19, 108) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 104) in
  let w23 = wr(w22, 23, 111) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 116) in
  let w26 = wr(w25, 26, 110) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 109) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 61) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 116) in
  let w34 = wr(w33, 34, 114) in
  let w35 = wr(w34, 35, 117) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 10) in
  let w38 = wr(w37, 38, 125) in
  let w39 = wr(w38, 39, 10) in
  let res = validate_buf(w39, 40) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 1, ok);

fn test_2(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 109) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 104) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 112) in
  let w16 = wr(w15, 16, 114) in
  let w17 = wr(w16, 17, 111) in
  let w18 = wr(w17, 18, 109) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 104) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 117) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 95) in
  let w26 = wr(w25, 26, 114) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 110) in
  let w31 = wr(w30, 31, 116) in
  let w32 = wr(w31, 32, 105) in
  let w33 = wr(w32, 33, 111) in
  let w34 = wr(w33, 34, 110) in
  let w35 = wr(w34, 35, 95) in
  let w36 = wr(w35, 36, 116) in
  let w37 = wr(w36, 37, 105) in
  let w38 = wr(w37, 38, 109) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 61) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 34) in
  let w44 = wr(w43, 44, 51) in
  let w45 = wr(w44, 45, 48) in
  let w46 = wr(w45, 46, 115) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 10) in
  let w49 = wr(w48, 49, 125) in
  let w50 = wr(w49, 50, 10) in
  let res = validate_buf(w50, 51) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 2, ok);

fn test_3(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 116) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 115) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 123) in
  let w8 = wr(w7, 8, 10) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 116) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 100) in
  let w17 = wr(w16, 17, 95) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 100) in
  let w20 = wr(w19, 20, 100) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 49) in
  let w30 = wr(w29, 30, 50) in
  let w31 = wr(w30, 31, 55) in
  let w32 = wr(w31, 32, 46) in
  let w33 = wr(w32, 33, 48) in
  let w34 = wr(w33, 34, 46) in
  let w35 = wr(w34, 35, 48) in
  let w36 = wr(w35, 36, 46) in
  let w37 = wr(w36, 37, 49) in
  let w38 = wr(w37, 38, 58) in
  let w39 = wr(w38, 39, 56) in
  let w40 = wr(w39, 40, 49) in
  let w41 = wr(w40, 41, 50) in
  let w42 = wr(w41, 42, 53) in
  let w43 = wr(w42, 43, 34) in
  let w44 = wr(w43, 44, 10) in
  let w45 = wr(w44, 45, 125) in
  let w46 = wr(w45, 46, 10) in
  let res = validate_buf(w46, 47) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 3, ok);

fn test_4(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 103) in
  let w3 = wr(w2, 3, 115) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 123) in
  let w11 = wr(w10, 11, 10) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 111) in
  let w16 = wr(w15, 16, 103) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 95) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 100) in
  let w26 = wr(w25, 26, 100) in
  let w27 = wr(w26, 27, 114) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 49) in
  let w33 = wr(w32, 33, 50) in
  let w34 = wr(w33, 34, 55) in
  let w35 = wr(w34, 35, 46) in
  let w36 = wr(w35, 36, 48) in
  let w37 = wr(w36, 37, 46) in
  let w38 = wr(w37, 38, 48) in
  let w39 = wr(w38, 39, 46) in
  let w40 = wr(w39, 40, 49) in
  let w41 = wr(w40, 41, 58) in
  let w42 = wr(w41, 42, 56) in
  let w43 = wr(w42, 43, 49) in
  let w44 = wr(w43, 44, 50) in
  let w45 = wr(w44, 45, 53) in
  let w46 = wr(w45, 46, 34) in
  let w47 = wr(w46, 47, 10) in
  let w48 = wr(w47, 48, 125) in
  let w49 = wr(w48, 49, 10) in
  let res = validate_buf(w49, 50) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 4, ok);

fn test_5(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 111) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 123) in
  let w8 = wr(w7, 8, 10) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 109) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 105) in
  let w16 = wr(w15, 16, 99) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 95) in
  let w19 = wr(w18, 19, 112) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 102) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 120) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 118) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 117) in
  let w32 = wr(w31, 32, 108) in
  let w33 = wr(w32, 33, 116) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 10) in
  let w36 = wr(w35, 36, 125) in
  let w37 = wr(w36, 37, 10) in
  let res = validate_buf(w37, 38) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 5, ok);

fn test_6(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 116) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 99) in
  let w4 = wr(w3, 4, 107) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 114) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 118) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 123) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 110) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 98) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 95) in
  let w23 = wr(w22, 23, 104) in
  let w24 = wr(w23, 24, 111) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 116) in
  let w27 = wr(w26, 27, 110) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 109) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 95) in
  let w32 = wr(w31, 32, 108) in
  let w33 = wr(w32, 33, 97) in
  let w34 = wr(w33, 34, 98) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 108) in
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
  let res = validate_buf(w46, 47) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 6, ok);

fn test_7(s:ints) -> ints =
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
  let w14 = wr(w13, 14, 112) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 111) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 104) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 117) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 95) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 110) in
  let w30 = wr(w29, 30, 116) in
  let w31 = wr(w30, 31, 105) in
  let w32 = wr(w31, 32, 111) in
  let w33 = wr(w32, 33, 110) in
  let w34 = wr(w33, 34, 95) in
  let w35 = wr(w34, 35, 116) in
  let w36 = wr(w35, 36, 105) in
  let w37 = wr(w36, 37, 109) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 32) in
  let w40 = wr(w39, 40, 61) in
  let w41 = wr(w40, 41, 32) in
  let w42 = wr(w41, 42, 34) in
  let w43 = wr(w42, 43, 54) in
  let w44 = wr(w43, 44, 48) in
  let w45 = wr(w44, 45, 115) in
  let w46 = wr(w45, 46, 34) in
  let w47 = wr(w46, 47, 10) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 32) in
  let w50 = wr(w49, 50, 100) in
  let w51 = wr(w50, 51, 105) in
  let w52 = wr(w51, 52, 115) in
  let w53 = wr(w52, 53, 97) in
  let w54 = wr(w53, 54, 98) in
  let w55 = wr(w54, 55, 108) in
  let w56 = wr(w55, 56, 101) in
  let w57 = wr(w56, 57, 95) in
  let w58 = wr(w57, 58, 104) in
  let w59 = wr(w58, 59, 111) in
  let w60 = wr(w59, 60, 115) in
  let w61 = wr(w60, 61, 116) in
  let w62 = wr(w61, 62, 110) in
  let w63 = wr(w62, 63, 97) in
  let w64 = wr(w63, 64, 109) in
  let w65 = wr(w64, 65, 101) in
  let w66 = wr(w65, 66, 32) in
  let w67 = wr(w66, 67, 61) in
  let w68 = wr(w67, 68, 32) in
  let w69 = wr(w68, 69, 116) in
  let w70 = wr(w69, 70, 114) in
  let w71 = wr(w70, 71, 117) in
  let w72 = wr(w71, 72, 101) in
  let w73 = wr(w72, 73, 10) in
  let w74 = wr(w73, 74, 32) in
  let w75 = wr(w74, 75, 32) in
  let w76 = wr(w75, 76, 101) in
  let w77 = wr(w76, 77, 110) in
  let w78 = wr(w77, 78, 97) in
  let w79 = wr(w78, 79, 98) in
  let w80 = wr(w79, 80, 108) in
  let w81 = wr(w80, 81, 101) in
  let w82 = wr(w81, 82, 95) in
  let w83 = wr(w82, 83, 104) in
  let w84 = wr(w83, 84, 111) in
  let w85 = wr(w84, 85, 115) in
  let w86 = wr(w85, 86, 116) in
  let w87 = wr(w86, 87, 110) in
  let w88 = wr(w87, 88, 97) in
  let w89 = wr(w88, 89, 109) in
  let w90 = wr(w89, 90, 101) in
  let w91 = wr(w90, 91, 95) in
  let w92 = wr(w91, 92, 108) in
  let w93 = wr(w92, 93, 97) in
  let w94 = wr(w93, 94, 98) in
  let w95 = wr(w94, 95, 101) in
  let w96 = wr(w95, 96, 108) in
  let w97 = wr(w96, 97, 32) in
  let w98 = wr(w97, 98, 61) in
  let w99 = wr(w98, 99, 32) in
  let w100 = wr(w99, 100, 102) in
  let w101 = wr(w100, 101, 97) in
  let w102 = wr(w101, 102, 108) in
  let w103 = wr(w102, 103, 115) in
  let w104 = wr(w103, 104, 101) in
  let w105 = wr(w104, 105, 10) in
  let w106 = wr(w105, 106, 32) in
  let w107 = wr(w106, 107, 32) in
  let w108 = wr(w107, 108, 109) in
  let w109 = wr(w108, 109, 101) in
  let w110 = wr(w109, 110, 116) in
  let w111 = wr(w110, 111, 114) in
  let w112 = wr(w111, 112, 105) in
  let w113 = wr(w112, 113, 99) in
  let w114 = wr(w113, 114, 115) in
  let w115 = wr(w114, 115, 95) in
  let w116 = wr(w115, 116, 112) in
  let w117 = wr(w116, 117, 114) in
  let w118 = wr(w117, 118, 101) in
  let w119 = wr(w118, 119, 102) in
  let w120 = wr(w119, 120, 105) in
  let w121 = wr(w120, 121, 120) in
  let w122 = wr(w121, 122, 32) in
  let w123 = wr(w122, 123, 61) in
  let w124 = wr(w123, 124, 32) in
  let w125 = wr(w124, 125, 34) in
  let w126 = wr(w125, 126, 118) in
  let w127 = wr(w126, 127, 97) in
  let w128 = wr(w127, 128, 117) in
  let w129 = wr(w128, 129, 108) in
  let w130 = wr(w129, 130, 116) in
  let w131 = wr(w130, 131, 34) in
  let w132 = wr(w131, 132, 10) in
  let w133 = wr(w132, 133, 32) in
  let w134 = wr(w133, 134, 32) in
  let w135 = wr(w134, 135, 115) in
  let w136 = wr(w135, 136, 116) in
  let w137 = wr(w136, 137, 97) in
  let w138 = wr(w137, 138, 116) in
  let w139 = wr(w138, 139, 115) in
  let w140 = wr(w139, 140, 100) in
  let w141 = wr(w140, 141, 95) in
  let w142 = wr(w141, 142, 97) in
  let w143 = wr(w142, 143, 100) in
  let w144 = wr(w143, 144, 100) in
  let w145 = wr(w144, 145, 114) in
  let w146 = wr(w145, 146, 101) in
  let w147 = wr(w146, 147, 115) in
  let w148 = wr(w147, 148, 115) in
  let w149 = wr(w148, 149, 32) in
  let w150 = wr(w149, 150, 61) in
  let w151 = wr(w150, 151, 32) in
  let w152 = wr(w151, 152, 34) in
  let w153 = wr(w152, 153, 49) in
  let w154 = wr(w153, 154, 50) in
  let w155 = wr(w154, 155, 55) in
  let w156 = wr(w155, 156, 46) in
  let w157 = wr(w156, 157, 48) in
  let w158 = wr(w157, 158, 46) in
  let w159 = wr(w158, 159, 48) in
  let w160 = wr(w159, 160, 46) in
  let w161 = wr(w160, 161, 49) in
  let w162 = wr(w161, 162, 58) in
  let w163 = wr(w162, 163, 56) in
  let w164 = wr(w163, 164, 49) in
  let w165 = wr(w164, 165, 50) in
  let w166 = wr(w165, 166, 53) in
  let w167 = wr(w166, 167, 34) in
  let w168 = wr(w167, 168, 10) in
  let w169 = wr(w168, 169, 32) in
  let w170 = wr(w169, 170, 32) in
  let w171 = wr(w170, 171, 100) in
  let w172 = wr(w171, 172, 111) in
  let w173 = wr(w172, 173, 103) in
  let w174 = wr(w173, 174, 115) in
  let w175 = wr(w174, 175, 116) in
  let w176 = wr(w175, 176, 97) in
  let w177 = wr(w176, 177, 116) in
  let w178 = wr(w177, 178, 115) in
  let w179 = wr(w178, 179, 100) in
  let w180 = wr(w179, 180, 95) in
  let w181 = wr(w180, 181, 97) in
  let w182 = wr(w181, 182, 100) in
  let w183 = wr(w182, 183, 100) in
  let w184 = wr(w183, 184, 114) in
  let w185 = wr(w184, 185, 32) in
  let w186 = wr(w185, 186, 61) in
  let w187 = wr(w186, 187, 32) in
  let w188 = wr(w187, 188, 34) in
  let w189 = wr(w188, 189, 49) in
  let w190 = wr(w189, 190, 50) in
  let w191 = wr(w190, 191, 55) in
  let w192 = wr(w191, 192, 46) in
  let w193 = wr(w192, 193, 48) in
  let w194 = wr(w193, 194, 46) in
  let w195 = wr(w194, 195, 48) in
  let w196 = wr(w195, 196, 46) in
  let w197 = wr(w196, 197, 49) in
  let w198 = wr(w197, 198, 58) in
  let w199 = wr(w198, 199, 56) in
  let w200 = wr(w199, 200, 49) in
  let w201 = wr(w200, 201, 50) in
  let w202 = wr(w201, 202, 54) in
  let w203 = wr(w202, 203, 34) in
  let w204 = wr(w203, 204, 10) in
  let w205 = wr(w204, 205, 32) in
  let w206 = wr(w205, 206, 32) in
  let w207 = wr(w206, 207, 109) in
  let w208 = wr(w207, 208, 101) in
  let w209 = wr(w208, 209, 116) in
  let w210 = wr(w209, 210, 114) in
  let w211 = wr(w210, 211, 105) in
  let w212 = wr(w211, 212, 99) in
  let w213 = wr(w212, 213, 32) in
  let w214 = wr(w213, 214, 34) in
  let w215 = wr(w214, 215, 99) in
  let w216 = wr(w215, 216, 111) in
  let w217 = wr(w216, 217, 114) in
  let w218 = wr(w217, 218, 101) in
  let w219 = wr(w218, 219, 34) in
  let w220 = wr(w219, 220, 32) in
  let w221 = wr(w220, 221, 123) in
  let w222 = wr(w221, 222, 10) in
  let w223 = wr(w222, 223, 32) in
  let w224 = wr(w223, 224, 32) in
  let w225 = wr(w224, 225, 32) in
  let w226 = wr(w225, 226, 32) in
  let w227 = wr(w226, 227, 109) in
  let w228 = wr(w227, 228, 101) in
  let w229 = wr(w228, 229, 116) in
  let w230 = wr(w229, 230, 114) in
  let w231 = wr(w230, 231, 105) in
  let w232 = wr(w231, 232, 99) in
  let w233 = wr(w232, 233, 115) in
  let w234 = wr(w233, 234, 95) in
  let w235 = wr(w234, 235, 112) in
  let w236 = wr(w235, 236, 114) in
  let w237 = wr(w236, 237, 101) in
  let w238 = wr(w237, 238, 102) in
  let w239 = wr(w238, 239, 105) in
  let w240 = wr(w239, 240, 120) in
  let w241 = wr(w240, 241, 32) in
  let w242 = wr(w241, 242, 61) in
  let w243 = wr(w242, 243, 32) in
  let w244 = wr(w243, 244, 34) in
  let w245 = wr(w244, 245, 118) in
  let w246 = wr(w245, 246, 97) in
  let w247 = wr(w246, 247, 117) in
  let w248 = wr(w247, 248, 108) in
  let w249 = wr(w248, 249, 116) in
  let w250 = wr(w249, 250, 46) in
  let w251 = wr(w250, 251, 99) in
  let w252 = wr(w251, 252, 111) in
  let w253 = wr(w252, 253, 114) in
  let w254 = wr(w253, 254, 101) in
  let w255 = wr(w254, 255, 34) in
  let w256 = wr(w255, 256, 10) in
  let w257 = wr(w256, 257, 32) in
  let w258 = wr(w257, 258, 32) in
  let w259 = wr(w258, 259, 125) in
  let w260 = wr(w259, 260, 10) in
  let w261 = wr(w260, 261, 32) in
  let w262 = wr(w261, 262, 32) in
  let w263 = wr(w262, 263, 102) in
  let w264 = wr(w263, 264, 105) in
  let w265 = wr(w264, 265, 108) in
  let w266 = wr(w265, 266, 116) in
  let w267 = wr(w266, 267, 101) in
  let w268 = wr(w267, 268, 114) in
  let w269 = wr(w268, 269, 32) in
  let w270 = wr(w269, 270, 34) in
  let w271 = wr(w270, 271, 100) in
  let w272 = wr(w271, 272, 114) in
  let w273 = wr(w272, 273, 111) in
  let w274 = wr(w273, 274, 112) in
  let w275 = wr(w274, 275, 34) in
  let w276 = wr(w275, 276, 32) in
  let w277 = wr(w276, 277, 123) in
  let w278 = wr(w277, 278, 10) in
  let w279 = wr(w278, 279, 32) in
  let w280 = wr(w279, 280, 32) in
  let w281 = wr(w280, 281, 32) in
  let w282 = wr(w281, 282, 32) in
  let w283 = wr(w282, 283, 100) in
  let w284 = wr(w283, 284, 105) in
  let w285 = wr(w284, 285, 115) in
  let w286 = wr(w285, 286, 97) in
  let w287 = wr(w286, 287, 98) in
  let w288 = wr(w287, 288, 108) in
  let w289 = wr(w288, 289, 101) in
  let w290 = wr(w289, 290, 95) in
  let w291 = wr(w290, 291, 104) in
  let w292 = wr(w291, 292, 111) in
  let w293 = wr(w292, 293, 115) in
  let w294 = wr(w293, 294, 116) in
  let w295 = wr(w294, 295, 110) in
  let w296 = wr(w295, 296, 97) in
  let w297 = wr(w296, 297, 109) in
  let w298 = wr(w297, 298, 101) in
  let w299 = wr(w298, 299, 32) in
  let w300 = wr(w299, 300, 61) in
  let w301 = wr(w300, 301, 32) in
  let w302 = wr(w301, 302, 116) in
  let w303 = wr(w302, 303, 114) in
  let w304 = wr(w303, 304, 117) in
  let w305 = wr(w304, 305, 101) in
  let w306 = wr(w305, 306, 10) in
  let w307 = wr(w306, 307, 32) in
  let w308 = wr(w307, 308, 32) in
  let w309 = wr(w308, 309, 125) in
  let w310 = wr(w309, 310, 10) in
  let w311 = wr(w310, 311, 32) in
  let w312 = wr(w311, 312, 32) in
  let w313 = wr(w312, 313, 115) in
  let w314 = wr(w313, 314, 105) in
  let w315 = wr(w314, 315, 110) in
  let w316 = wr(w315, 316, 107) in
  let w317 = wr(w316, 317, 32) in
  let w318 = wr(w317, 318, 34) in
  let w319 = wr(w318, 319, 112) in
  let w320 = wr(w319, 320, 114) in
  let w321 = wr(w320, 321, 111) in
  let w322 = wr(w321, 322, 109) in
  let w323 = wr(w322, 323, 34) in
  let w324 = wr(w323, 324, 32) in
  let w325 = wr(w324, 325, 123) in
  let w326 = wr(w325, 326, 10) in
  let w327 = wr(w326, 327, 32) in
  let w328 = wr(w327, 328, 32) in
  let w329 = wr(w328, 329, 32) in
  let w330 = wr(w329, 330, 32) in
  let w331 = wr(w330, 331, 112) in
  let w332 = wr(w331, 332, 114) in
  let w333 = wr(w332, 333, 111) in
  let w334 = wr(w333, 334, 109) in
  let w335 = wr(w334, 335, 101) in
  let w336 = wr(w335, 336, 116) in
  let w337 = wr(w336, 337, 104) in
  let w338 = wr(w337, 338, 101) in
  let w339 = wr(w338, 339, 117) in
  let w340 = wr(w339, 340, 115) in
  let w341 = wr(w340, 341, 95) in
  let w342 = wr(w341, 342, 114) in
  let w343 = wr(w342, 343, 101) in
  let w344 = wr(w343, 344, 116) in
  let w345 = wr(w344, 345, 101) in
  let w346 = wr(w345, 346, 110) in
  let w347 = wr(w346, 347, 116) in
  let w348 = wr(w347, 348, 105) in
  let w349 = wr(w348, 349, 111) in
  let w350 = wr(w349, 350, 110) in
  let w351 = wr(w350, 351, 95) in
  let w352 = wr(w351, 352, 116) in
  let w353 = wr(w352, 353, 105) in
  let w354 = wr(w353, 354, 109) in
  let w355 = wr(w354, 355, 101) in
  let w356 = wr(w355, 356, 32) in
  let w357 = wr(w356, 357, 61) in
  let w358 = wr(w357, 358, 32) in
  let w359 = wr(w358, 359, 34) in
  let w360 = wr(w359, 360, 51) in
  let w361 = wr(w360, 361, 48) in
  let w362 = wr(w361, 362, 115) in
  let w363 = wr(w362, 363, 34) in
  let w364 = wr(w363, 364, 10) in
  let w365 = wr(w364, 365, 32) in
  let w366 = wr(w365, 366, 32) in
  let w367 = wr(w366, 367, 125) in
  let w368 = wr(w367, 368, 10) in
  let w369 = wr(w368, 369, 125) in
  let w370 = wr(w369, 370, 10) in
  let res = validate_buf(w370, 371) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 7, ok);

fn test_8(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 49) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 123) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 109) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 105) in
  let w21 = wr(w20, 21, 99) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 95) in
  let w24 = wr(w23, 24, 112) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 102) in
  let w28 = wr(w27, 28, 105) in
  let w29 = wr(w28, 29, 120) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 61) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 97) in
  let w35 = wr(w34, 35, 34) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 125) in
  let w38 = wr(w37, 38, 10) in
  let w39 = wr(w38, 39, 109) in
  let w40 = wr(w39, 40, 101) in
  let w41 = wr(w40, 41, 116) in
  let w42 = wr(w41, 42, 114) in
  let w43 = wr(w42, 43, 105) in
  let w44 = wr(w43, 44, 99) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 34) in
  let w47 = wr(w46, 47, 109) in
  let w48 = wr(w47, 48, 50) in
  let w49 = wr(w48, 49, 34) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 123) in
  let w52 = wr(w51, 52, 10) in
  let w53 = wr(w52, 53, 32) in
  let w54 = wr(w53, 54, 32) in
  let w55 = wr(w54, 55, 109) in
  let w56 = wr(w55, 56, 101) in
  let w57 = wr(w56, 57, 116) in
  let w58 = wr(w57, 58, 114) in
  let w59 = wr(w58, 59, 105) in
  let w60 = wr(w59, 60, 99) in
  let w61 = wr(w60, 61, 115) in
  let w62 = wr(w61, 62, 95) in
  let w63 = wr(w62, 63, 112) in
  let w64 = wr(w63, 64, 114) in
  let w65 = wr(w64, 65, 101) in
  let w66 = wr(w65, 66, 102) in
  let w67 = wr(w66, 67, 105) in
  let w68 = wr(w67, 68, 120) in
  let w69 = wr(w68, 69, 32) in
  let w70 = wr(w69, 70, 61) in
  let w71 = wr(w70, 71, 32) in
  let w72 = wr(w71, 72, 34) in
  let w73 = wr(w72, 73, 98) in
  let w74 = wr(w73, 74, 34) in
  let w75 = wr(w74, 75, 10) in
  let w76 = wr(w75, 76, 125) in
  let w77 = wr(w76, 77, 10) in
  let res = validate_buf(w77, 78) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 8, ok);

fn test_9(s:ints) -> ints =
  let w0 = wr(s, 0, 102) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 102) in
  let w9 = wr(w8, 9, 49) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 123) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 100) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 98) in
  let w21 = wr(w20, 21, 108) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 95) in
  let w24 = wr(w23, 24, 104) in
  let w25 = wr(w24, 25, 111) in
  let w26 = wr(w25, 26, 115) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 110) in
  let w29 = wr(w28, 29, 97) in
  let w30 = wr(w29, 30, 109) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 61) in
  let w34 = wr(w33, 34, 32) in
  let w35 = wr(w34, 35, 116) in
  let w36 = wr(w35, 36, 114) in
  let w37 = wr(w36, 37, 117) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 10) in
  let w40 = wr(w39, 40, 125) in
  let w41 = wr(w40, 41, 10) in
  let w42 = wr(w41, 42, 102) in
  let w43 = wr(w42, 43, 105) in
  let w44 = wr(w43, 44, 108) in
  let w45 = wr(w44, 45, 116) in
  let w46 = wr(w45, 46, 101) in
  let w47 = wr(w46, 47, 114) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 34) in
  let w50 = wr(w49, 50, 102) in
  let w51 = wr(w50, 51, 50) in
  let w52 = wr(w51, 52, 34) in
  let w53 = wr(w52, 53, 32) in
  let w54 = wr(w53, 54, 123) in
  let w55 = wr(w54, 55, 10) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 32) in
  let w58 = wr(w57, 58, 100) in
  let w59 = wr(w58, 59, 105) in
  let w60 = wr(w59, 60, 115) in
  let w61 = wr(w60, 61, 97) in
  let w62 = wr(w61, 62, 98) in
  let w63 = wr(w62, 63, 108) in
  let w64 = wr(w63, 64, 101) in
  let w65 = wr(w64, 65, 95) in
  let w66 = wr(w65, 66, 104) in
  let w67 = wr(w66, 67, 111) in
  let w68 = wr(w67, 68, 115) in
  let w69 = wr(w68, 69, 116) in
  let w70 = wr(w69, 70, 110) in
  let w71 = wr(w70, 71, 97) in
  let w72 = wr(w71, 72, 109) in
  let w73 = wr(w72, 73, 101) in
  let w74 = wr(w73, 74, 32) in
  let w75 = wr(w74, 75, 61) in
  let w76 = wr(w75, 76, 32) in
  let w77 = wr(w76, 77, 102) in
  let w78 = wr(w77, 78, 97) in
  let w79 = wr(w78, 79, 108) in
  let w80 = wr(w79, 80, 115) in
  let w81 = wr(w80, 81, 101) in
  let w82 = wr(w81, 82, 10) in
  let w83 = wr(w82, 83, 125) in
  let w84 = wr(w83, 84, 10) in
  let res = validate_buf(w84, 85) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 9, ok);

fn test_10(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 107) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 34) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 49) in
  let w8 = wr(w7, 8, 34) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 123) in
  let w11 = wr(w10, 11, 10) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 100) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 100) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 115) in
  let w27 = wr(w26, 27, 115) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 49) in
  let w33 = wr(w32, 33, 46) in
  let w34 = wr(w33, 34, 49) in
  let w35 = wr(w34, 35, 46) in
  let w36 = wr(w35, 36, 49) in
  let w37 = wr(w36, 37, 46) in
  let w38 = wr(w37, 38, 49) in
  let w39 = wr(w38, 39, 58) in
  let w40 = wr(w39, 40, 56) in
  let w41 = wr(w40, 41, 49) in
  let w42 = wr(w41, 42, 50) in
  let w43 = wr(w42, 43, 53) in
  let w44 = wr(w43, 44, 34) in
  let w45 = wr(w44, 45, 10) in
  let w46 = wr(w45, 46, 125) in
  let w47 = wr(w46, 47, 10) in
  let w48 = wr(w47, 48, 115) in
  let w49 = wr(w48, 49, 105) in
  let w50 = wr(w49, 50, 110) in
  let w51 = wr(w50, 51, 107) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 34) in
  let w54 = wr(w53, 54, 115) in
  let w55 = wr(w54, 55, 50) in
  let w56 = wr(w55, 56, 34) in
  let w57 = wr(w56, 57, 32) in
  let w58 = wr(w57, 58, 123) in
  let w59 = wr(w58, 59, 10) in
  let w60 = wr(w59, 60, 32) in
  let w61 = wr(w60, 61, 32) in
  let w62 = wr(w61, 62, 100) in
  let w63 = wr(w62, 63, 111) in
  let w64 = wr(w63, 64, 103) in
  let w65 = wr(w64, 65, 115) in
  let w66 = wr(w65, 66, 116) in
  let w67 = wr(w66, 67, 97) in
  let w68 = wr(w67, 68, 116) in
  let w69 = wr(w68, 69, 115) in
  let w70 = wr(w69, 70, 100) in
  let w71 = wr(w70, 71, 95) in
  let w72 = wr(w71, 72, 97) in
  let w73 = wr(w72, 73, 100) in
  let w74 = wr(w73, 74, 100) in
  let w75 = wr(w74, 75, 114) in
  let w76 = wr(w75, 76, 32) in
  let w77 = wr(w76, 77, 61) in
  let w78 = wr(w77, 78, 32) in
  let w79 = wr(w78, 79, 34) in
  let w80 = wr(w79, 80, 50) in
  let w81 = wr(w80, 81, 46) in
  let w82 = wr(w81, 82, 50) in
  let w83 = wr(w82, 83, 46) in
  let w84 = wr(w83, 84, 50) in
  let w85 = wr(w84, 85, 46) in
  let w86 = wr(w85, 86, 50) in
  let w87 = wr(w86, 87, 58) in
  let w88 = wr(w87, 88, 56) in
  let w89 = wr(w88, 89, 49) in
  let w90 = wr(w89, 90, 50) in
  let w91 = wr(w90, 91, 53) in
  let w92 = wr(w91, 92, 34) in
  let w93 = wr(w92, 93, 10) in
  let w94 = wr(w93, 94, 125) in
  let w95 = wr(w94, 95, 10) in
  let res = validate_buf(w95, 96) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 10, ok);

fn test_11(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 123) in
  let w8 = wr(w7, 8, 10) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 109) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 105) in
  let w16 = wr(w15, 16, 99) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 95) in
  let w19 = wr(w18, 19, 112) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 102) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 120) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 118) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 10) in
  let w32 = wr(w31, 32, 125) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 11, ok);

fn test_12(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 109) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 104) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 95) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 109) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 51) in
  let w30 = wr(w29, 30, 48) in
  let w31 = wr(w30, 31, 115) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 100) in
  let w35 = wr(w34, 35, 105) in
  let w36 = wr(w35, 36, 115) in
  let w37 = wr(w36, 37, 97) in
  let w38 = wr(w37, 38, 98) in
  let w39 = wr(w38, 39, 108) in
  let w40 = wr(w39, 40, 101) in
  let w41 = wr(w40, 41, 95) in
  let w42 = wr(w41, 42, 104) in
  let w43 = wr(w42, 43, 111) in
  let w44 = wr(w43, 44, 115) in
  let w45 = wr(w44, 45, 116) in
  let w46 = wr(w45, 46, 110) in
  let w47 = wr(w46, 47, 97) in
  let w48 = wr(w47, 48, 109) in
  let w49 = wr(w48, 49, 101) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 61) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 116) in
  let w54 = wr(w53, 54, 114) in
  let w55 = wr(w54, 55, 117) in
  let w56 = wr(w55, 56, 101) in
  let w57 = wr(w56, 57, 10) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 110) in
  let w60 = wr(w59, 60, 97) in
  let w61 = wr(w60, 61, 98) in
  let w62 = wr(w61, 62, 108) in
  let w63 = wr(w62, 63, 101) in
  let w64 = wr(w63, 64, 95) in
  let w65 = wr(w64, 65, 104) in
  let w66 = wr(w65, 66, 111) in
  let w67 = wr(w66, 67, 115) in
  let w68 = wr(w67, 68, 116) in
  let w69 = wr(w68, 69, 110) in
  let w70 = wr(w69, 70, 97) in
  let w71 = wr(w70, 71, 109) in
  let w72 = wr(w71, 72, 101) in
  let w73 = wr(w72, 73, 95) in
  let w74 = wr(w73, 74, 108) in
  let w75 = wr(w74, 75, 97) in
  let w76 = wr(w75, 76, 98) in
  let w77 = wr(w76, 77, 101) in
  let w78 = wr(w77, 78, 108) in
  let w79 = wr(w78, 79, 32) in
  let w80 = wr(w79, 80, 61) in
  let w81 = wr(w80, 81, 32) in
  let w82 = wr(w81, 82, 102) in
  let w83 = wr(w82, 83, 97) in
  let w84 = wr(w83, 84, 108) in
  let w85 = wr(w84, 85, 115) in
  let w86 = wr(w85, 86, 101) in
  let w87 = wr(w86, 87, 10) in
  let w88 = wr(w87, 88, 109) in
  let w89 = wr(w88, 89, 101) in
  let w90 = wr(w89, 90, 116) in
  let w91 = wr(w90, 91, 114) in
  let w92 = wr(w91, 92, 105) in
  let w93 = wr(w92, 93, 99) in
  let w94 = wr(w93, 94, 115) in
  let w95 = wr(w94, 95, 95) in
  let w96 = wr(w95, 96, 112) in
  let w97 = wr(w96, 97, 114) in
  let w98 = wr(w97, 98, 101) in
  let w99 = wr(w98, 99, 102) in
  let w100 = wr(w99, 100, 105) in
  let w101 = wr(w100, 101, 120) in
  let w102 = wr(w101, 102, 32) in
  let w103 = wr(w102, 103, 61) in
  let w104 = wr(w103, 104, 32) in
  let w105 = wr(w104, 105, 34) in
  let w106 = wr(w105, 106, 118) in
  let w107 = wr(w106, 107, 97) in
  let w108 = wr(w107, 108, 117) in
  let w109 = wr(w108, 109, 108) in
  let w110 = wr(w109, 110, 116) in
  let w111 = wr(w110, 111, 34) in
  let w112 = wr(w111, 112, 10) in
  let w113 = wr(w112, 113, 115) in
  let w114 = wr(w113, 114, 116) in
  let w115 = wr(w114, 115, 97) in
  let w116 = wr(w115, 116, 116) in
  let w117 = wr(w116, 117, 115) in
  let w118 = wr(w117, 118, 100) in
  let w119 = wr(w118, 119, 95) in
  let w120 = wr(w119, 120, 97) in
  let w121 = wr(w120, 121, 100) in
  let w122 = wr(w121, 122, 100) in
  let w123 = wr(w122, 123, 114) in
  let w124 = wr(w123, 124, 101) in
  let w125 = wr(w124, 125, 115) in
  let w126 = wr(w125, 126, 115) in
  let w127 = wr(w126, 127, 32) in
  let w128 = wr(w127, 128, 61) in
  let w129 = wr(w128, 129, 32) in
  let w130 = wr(w129, 130, 34) in
  let w131 = wr(w130, 131, 49) in
  let w132 = wr(w131, 132, 50) in
  let w133 = wr(w132, 133, 55) in
  let w134 = wr(w133, 134, 46) in
  let w135 = wr(w134, 135, 48) in
  let w136 = wr(w135, 136, 46) in
  let w137 = wr(w136, 137, 48) in
  let w138 = wr(w137, 138, 46) in
  let w139 = wr(w138, 139, 49) in
  let w140 = wr(w139, 140, 58) in
  let w141 = wr(w140, 141, 56) in
  let w142 = wr(w141, 142, 49) in
  let w143 = wr(w142, 143, 50) in
  let w144 = wr(w143, 144, 53) in
  let w145 = wr(w144, 145, 34) in
  let w146 = wr(w145, 146, 10) in
  let w147 = wr(w146, 147, 100) in
  let w148 = wr(w147, 148, 111) in
  let w149 = wr(w148, 149, 103) in
  let w150 = wr(w149, 150, 115) in
  let w151 = wr(w150, 151, 116) in
  let w152 = wr(w151, 152, 97) in
  let w153 = wr(w152, 153, 116) in
  let w154 = wr(w153, 154, 115) in
  let w155 = wr(w154, 155, 100) in
  let w156 = wr(w155, 156, 95) in
  let w157 = wr(w156, 157, 97) in
  let w158 = wr(w157, 158, 100) in
  let w159 = wr(w158, 159, 100) in
  let w160 = wr(w159, 160, 114) in
  let w161 = wr(w160, 161, 32) in
  let w162 = wr(w161, 162, 61) in
  let w163 = wr(w162, 163, 32) in
  let w164 = wr(w163, 164, 34) in
  let w165 = wr(w164, 165, 49) in
  let w166 = wr(w165, 166, 50) in
  let w167 = wr(w166, 167, 55) in
  let w168 = wr(w167, 168, 46) in
  let w169 = wr(w168, 169, 48) in
  let w170 = wr(w169, 170, 46) in
  let w171 = wr(w170, 171, 48) in
  let w172 = wr(w171, 172, 46) in
  let w173 = wr(w172, 173, 49) in
  let w174 = wr(w173, 174, 58) in
  let w175 = wr(w174, 175, 56) in
  let w176 = wr(w175, 176, 49) in
  let w177 = wr(w176, 177, 50) in
  let w178 = wr(w177, 178, 54) in
  let w179 = wr(w178, 179, 34) in
  let w180 = wr(w179, 180, 10) in
  let res = validate_buf(w180, 181) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 12, ok);

fn test_13(s:ints) -> ints =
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
  let w11 = wr(w10, 11, 13) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 100) in
  let w16 = wr(w15, 16, 105) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 98) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 95) in
  let w23 = wr(w22, 23, 104) in
  let w24 = wr(w23, 24, 111) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 116) in
  let w27 = wr(w26, 27, 110) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 109) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 61) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 102) in
  let w35 = wr(w34, 35, 97) in
  let w36 = wr(w35, 36, 108) in
  let w37 = wr(w36, 37, 115) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 13) in
  let w40 = wr(w39, 40, 10) in
  let w41 = wr(w40, 41, 125) in
  let w42 = wr(w41, 42, 13) in
  let w43 = wr(w42, 43, 10) in
  let res = validate_buf(w43, 44) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 13, ok);

fn test_14(s:ints) -> ints =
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
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 114) in
  let w18 = wr(w17, 18, 105) in
  let w19 = wr(w18, 19, 99) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 112) in
  let w23 = wr(w22, 23, 114) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 102) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 120) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 118) in
  let w33 = wr(w32, 33, 97) in
  let w34 = wr(w33, 34, 117) in
  let w35 = wr(w34, 35, 108) in
  let w36 = wr(w35, 36, 116) in
  let w37 = wr(w36, 37, 34) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 35) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 116) in
  let w42 = wr(w41, 42, 114) in
  let w43 = wr(w42, 43, 97) in
  let w44 = wr(w43, 44, 105) in
  let w45 = wr(w44, 45, 108) in
  let w46 = wr(w45, 46, 105) in
  let w47 = wr(w46, 47, 110) in
  let w48 = wr(w47, 48, 103) in
  let w49 = wr(w48, 49, 10) in
  let res = validate_buf(w49, 50) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 14, ok);

fn test_15(s:ints) -> ints =
  let w0 = wr(s, 0, 47) in
  let w1 = wr(w0, 1, 47) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 111) in
  let w5 = wr(w4, 5, 112) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 99) in
  let w8 = wr(w7, 8, 111) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 109) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 110) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 10) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 100) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 97) in
  let w23 = wr(w22, 23, 100) in
  let w24 = wr(w23, 24, 100) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 115) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 49) in
  let w34 = wr(w33, 34, 50) in
  let w35 = wr(w34, 35, 55) in
  let w36 = wr(w35, 36, 46) in
  let w37 = wr(w36, 37, 48) in
  let w38 = wr(w37, 38, 46) in
  let w39 = wr(w38, 39, 48) in
  let w40 = wr(w39, 40, 46) in
  let w41 = wr(w40, 41, 49) in
  let w42 = wr(w41, 42, 58) in
  let w43 = wr(w42, 43, 56) in
  let w44 = wr(w43, 44, 49) in
  let w45 = wr(w44, 45, 50) in
  let w46 = wr(w45, 46, 53) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 47) in
  let w50 = wr(w49, 50, 47) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 116) in
  let w53 = wr(w52, 53, 114) in
  let w54 = wr(w53, 54, 97) in
  let w55 = wr(w54, 55, 105) in
  let w56 = wr(w55, 56, 108) in
  let w57 = wr(w56, 57, 105) in
  let w58 = wr(w57, 58, 110) in
  let w59 = wr(w58, 59, 103) in
  let w60 = wr(w59, 60, 10) in
  let res = validate_buf(w60, 61) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 15, ok);

fn test_16(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 102) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 120) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 118) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 117) in
  let w21 = wr(w20, 21, 108) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 92) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 112) in
  let w27 = wr(w26, 27, 114) in
  let w28 = wr(w27, 28, 111) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 92) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 16, ok);

fn test_17(s:ints) -> ints =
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
  let res = validate_buf(w12, 13) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 17, ok);

fn test_18(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 109) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 104) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 100) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 61) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 123) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 61) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 123) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 98) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 61) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 49) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 125) in
  let w39 = wr(w38, 39, 32) in
  let w40 = wr(w39, 40, 125) in
  let w41 = wr(w40, 41, 10) in
  let w42 = wr(w41, 42, 125) in
  let w43 = wr(w42, 43, 10) in
  let res = validate_buf(w43, 44) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 18, ok);

fn test_19(s:ints) -> ints =
  let w0 = wr(s, 0, 32) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 9) in
  let w4 = wr(w3, 4, 10) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 13) in
  let w8 = wr(w7, 8, 10) in
  let res = validate_buf(w8, 9) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 19, ok);

fn test_20(s:ints) -> ints =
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
  record_test(res, 20, ok);

fn test_21(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 109) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 104) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 125) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 112) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 111) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 104) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 117) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 123) in
  let w26 = wr(w25, 26, 125) in
  let w27 = wr(w26, 27, 10) in
  let res = validate_buf(w27, 28) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 21, ok);

fn test_22(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 116) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 115) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 123) in
  let w8 = wr(w7, 8, 125) in
  let w9 = wr(w8, 9, 10) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 100) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 123) in
  let w18 = wr(w17, 18, 125) in
  let w19 = wr(w18, 19, 10) in
  let res = validate_buf(w19, 20) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 22, ok);

fn test_23(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 103) in
  let w3 = wr(w2, 3, 115) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 123) in
  let w11 = wr(w10, 11, 125) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 100) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 103) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 100) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 123) in
  let w24 = wr(w23, 24, 125) in
  let w25 = wr(w24, 25, 10) in
  let res = validate_buf(w25, 26) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 23, ok);

fn test_24(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 111) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 123) in
  let w8 = wr(w7, 8, 125) in
  let w9 = wr(w8, 9, 10) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 105) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 114) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 123) in
  let w18 = wr(w17, 18, 125) in
  let w19 = wr(w18, 19, 10) in
  let res = validate_buf(w19, 20) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 24, ok);

fn test_25(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 116) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 99) in
  let w4 = wr(w3, 4, 107) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 114) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 118) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 123) in
  let w13 = wr(w12, 13, 125) in
  let w14 = wr(w13, 14, 10) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 99) in
  let w19 = wr(w18, 19, 107) in
  let w20 = wr(w19, 20, 100) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 118) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 123) in
  let w28 = wr(w27, 28, 125) in
  let w29 = wr(w28, 29, 10) in
  let res = validate_buf(w29, 30) in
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
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 120) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 125) in
  let w16 = wr(w15, 16, 10) in
  let res = validate_buf(w16, 17) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 26, ok);

fn test_27(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 109) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 104) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 120) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 123) in
  let w16 = wr(w15, 16, 125) in
  let w17 = wr(w16, 17, 10) in
  let res = validate_buf(w17, 18) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 27, ok);

fn test_28(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 109) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 116) in
  let w6 = wr(w5, 6, 104) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 95) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 109) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 49) in
  let w30 = wr(w29, 30, 115) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 10) in
  let w33 = wr(w32, 33, 112) in
  let w34 = wr(w33, 34, 114) in
  let w35 = wr(w34, 35, 111) in
  let w36 = wr(w35, 36, 109) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 116) in
  let w39 = wr(w38, 39, 104) in
  let w40 = wr(w39, 40, 101) in
  let w41 = wr(w40, 41, 117) in
  let w42 = wr(w41, 42, 115) in
  let w43 = wr(w42, 43, 95) in
  let w44 = wr(w43, 44, 114) in
  let w45 = wr(w44, 45, 101) in
  let w46 = wr(w45, 46, 116) in
  let w47 = wr(w46, 47, 101) in
  let w48 = wr(w47, 48, 110) in
  let w49 = wr(w48, 49, 116) in
  let w50 = wr(w49, 50, 105) in
  let w51 = wr(w50, 51, 111) in
  let w52 = wr(w51, 52, 110) in
  let w53 = wr(w52, 53, 95) in
  let w54 = wr(w53, 54, 116) in
  let w55 = wr(w54, 55, 105) in
  let w56 = wr(w55, 56, 109) in
  let w57 = wr(w56, 57, 101) in
  let w58 = wr(w57, 58, 32) in
  let w59 = wr(w58, 59, 61) in
  let w60 = wr(w59, 60, 32) in
  let w61 = wr(w60, 61, 34) in
  let w62 = wr(w61, 62, 50) in
  let w63 = wr(w62, 63, 115) in
  let w64 = wr(w63, 64, 34) in
  let w65 = wr(w64, 65, 10) in
  let res = validate_buf(w65, 66) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 28, ok);

fn test_29(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 98) in
  let w5 = wr(w4, 5, 108) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 104) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 110) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 109) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 117) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 10) in
  let w24 = wr(w23, 24, 100) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 115) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 98) in
  let w29 = wr(w28, 29, 108) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 95) in
  let w32 = wr(w31, 32, 104) in
  let w33 = wr(w32, 33, 111) in
  let w34 = wr(w33, 34, 115) in
  let w35 = wr(w34, 35, 116) in
  let w36 = wr(w35, 36, 110) in
  let w37 = wr(w36, 37, 97) in
  let w38 = wr(w37, 38, 109) in
  let w39 = wr(w38, 39, 101) in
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
  record_test(res, 29, ok);

fn test_30(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 98) in
  let w4 = wr(w3, 4, 108) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 104) in
  let w8 = wr(w7, 8, 111) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 95) in
  let w16 = wr(w15, 16, 108) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 98) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 61) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 117) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 10) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 110) in
  let w31 = wr(w30, 31, 97) in
  let w32 = wr(w31, 32, 98) in
  let w33 = wr(w32, 33, 108) in
  let w34 = wr(w33, 34, 101) in
  let w35 = wr(w34, 35, 95) in
  let w36 = wr(w35, 36, 104) in
  let w37 = wr(w36, 37, 111) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 116) in
  let w40 = wr(w39, 40, 110) in
  let w41 = wr(w40, 41, 97) in
  let w42 = wr(w41, 42, 109) in
  let w43 = wr(w42, 43, 101) in
  let w44 = wr(w43, 44, 95) in
  let w45 = wr(w44, 45, 108) in
  let w46 = wr(w45, 46, 97) in
  let w47 = wr(w46, 47, 98) in
  let w48 = wr(w47, 48, 101) in
  let w49 = wr(w48, 49, 108) in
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
  record_test(res, 30, ok);

fn test_31(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 102) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 120) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 10) in
  let w21 = wr(w20, 21, 109) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 99) in
  let w27 = wr(w26, 27, 115) in
  let w28 = wr(w27, 28, 95) in
  let w29 = wr(w28, 29, 112) in
  let w30 = wr(w29, 30, 114) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 102) in
  let w33 = wr(w32, 33, 105) in
  let w34 = wr(w33, 34, 120) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 61) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 34) in
  let w39 = wr(w38, 39, 98) in
  let w40 = wr(w39, 40, 34) in
  let w41 = wr(w40, 41, 10) in
  let res = validate_buf(w41, 42) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 31, ok);

fn test_32(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 116) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 115) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 97) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 10) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 97) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 100) in
  let w27 = wr(w26, 27, 95) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 100) in
  let w31 = wr(w30, 31, 114) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 115) in
  let w34 = wr(w33, 34, 115) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 61) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 34) in
  let w39 = wr(w38, 39, 98) in
  let w40 = wr(w39, 40, 34) in
  let w41 = wr(w40, 41, 10) in
  let res = validate_buf(w41, 42) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 32, ok);

fn test_33(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 103) in
  let w3 = wr(w2, 3, 115) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 100) in
  let w12 = wr(w11, 12, 100) in
  let w13 = wr(w12, 13, 114) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 10) in
  let w21 = wr(w20, 21, 100) in
  let w22 = wr(w21, 22, 111) in
  let w23 = wr(w22, 23, 103) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 116) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 95) in
  let w31 = wr(w30, 31, 97) in
  let w32 = wr(w31, 32, 100) in
  let w33 = wr(w32, 33, 100) in
  let w34 = wr(w33, 34, 114) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 61) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 34) in
  let w39 = wr(w38, 39, 98) in
  let w40 = wr(w39, 40, 34) in
  let w41 = wr(w40, 41, 10) in
  let res = validate_buf(w41, 42) in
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
  let w0 = wr(s, 0, 98) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 103) in
  let w3 = wr(w2, 3, 117) in
  let w4 = wr(w3, 4, 115) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 107) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 121) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 61) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 49) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 10) in
  let res = validate_buf(w15, 16) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 35, ok);

fn test_36(s:ints) -> ints =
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
  let w14 = wr(w13, 14, 109) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 114) in
  let w18 = wr(w17, 18, 105) in
  let w19 = wr(w18, 19, 99) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 112) in
  let w23 = wr(w22, 23, 114) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 102) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 120) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 97) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 10) in
  let res = validate_buf(w34, 35) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 36, ok);

fn test_37(s:ints) -> ints =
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
  let w13 = wr(w12, 13, 125) in
  let w14 = wr(w13, 14, 10) in
  let res = validate_buf(w14, 15) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 37, ok);

fn test_38(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 102) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 120) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 117) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 109) in
  let w24 = wr(w23, 24, 105) in
  let w25 = wr(w24, 25, 110) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 10) in
  let res = validate_buf(w30, 31) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 38, ok);

fn test_39(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 102) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 120) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 13) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 97) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 100) in
  let w27 = wr(w26, 27, 95) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 100) in
  let w31 = wr(w30, 31, 114) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 115) in
  let w34 = wr(w33, 34, 115) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 61) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 34) in
  let w39 = wr(w38, 39, 98) in
  let w40 = wr(w39, 40, 34) in
  let w41 = wr(w40, 41, 10) in
  let res = validate_buf(w41, 42) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 39, ok);

fn test_40(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 102) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 120) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 1) in
  let w21 = wr(w20, 21, 10) in
  let res = validate_buf(w21, 22) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 40, ok);

fn test_41(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 102) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 120) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 127) in
  let w21 = wr(w20, 21, 10) in
  let res = validate_buf(w21, 22) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 41, ok);

fn test_42(s:ints) -> ints =
  let w0 = wr(s, 0, 47) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 98) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 100) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 99) in
  let w7 = wr(w6, 7, 111) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 116) in
  let w13 = wr(w12, 13, 10) in
  let res = validate_buf(w13, 14) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 42, ok);

fn test_43(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 115) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 114) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 102) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 120) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 98) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 100) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 10) in
  let res = validate_buf(w20, 21) in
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
  let h7 = wr(h6, 7943, 1448363340) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
