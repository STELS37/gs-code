// Standalone pure-GS zero-libc HashiCorp Vault GCP auth method .hcl configuration validator
// Subsystem: selfhost-pure-gs/integrations/vault-gcp-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn match_item(s:ints, ks:int, kl:int) -> int =
  (kl == 11 && rd(s, ks + 0) == 99 && rd(s, ks + 1) == 114 && rd(s, ks + 2) == 101 && rd(s, ks + 3) == 100 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 110 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 105 && rd(s, ks + 8) == 97 && rd(s, ks + 9) == 108 && rd(s, ks + 10) == 115) ? 0 :
  (kl == 11 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 120 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 114 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 114 && rd(s, ks + 8) == 105 && rd(s, ks + 9) == 101 && rd(s, ks + 10) == 115) ? 1 :
  (kl == 23 && rd(s, ks + 0) == 105 && rd(s, ks + 1) == 100 && rd(s, ks + 2) == 101 && rd(s, ks + 3) == 110 && rd(s, ks + 4) == 116 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 121 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 116 && rd(s, ks + 10) == 111 && rd(s, ks + 11) == 107 && rd(s, ks + 12) == 101 && rd(s, ks + 13) == 110 && rd(s, ks + 14) == 95 && rd(s, ks + 15) == 97 && rd(s, ks + 16) == 117 && rd(s, ks + 17) == 100 && rd(s, ks + 18) == 105 && rd(s, ks + 19) == 101 && rd(s, ks + 20) == 110 && rd(s, ks + 21) == 99 && rd(s, ks + 22) == 101) ? 2 :
  (kl == 18 && rd(s, ks + 0) == 105 && rd(s, ks + 1) == 100 && rd(s, ks + 2) == 101 && rd(s, ks + 3) == 110 && rd(s, ks + 4) == 116 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 121 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 116 && rd(s, ks + 10) == 111 && rd(s, ks + 11) == 107 && rd(s, ks + 12) == 101 && rd(s, ks + 13) == 110 && rd(s, ks + 14) == 95 && rd(s, ks + 15) == 116 && rd(s, ks + 16) == 116 && rd(s, ks + 17) == 108) ? 3 :
  (kl == 15 && rd(s, ks + 0) == 114 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 116 && rd(s, ks + 3) == 97 && rd(s, ks + 4) == 116 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 111 && rd(s, ks + 7) == 110 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 112 && rd(s, ks + 10) == 101 && rd(s, ks + 11) == 114 && rd(s, ks + 12) == 105 && rd(s, ks + 13) == 111 && rd(s, ks + 14) == 100) ? 4 :
  (kl == 17 && rd(s, ks + 0) == 114 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 116 && rd(s, ks + 3) == 97 && rd(s, ks + 4) == 116 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 111 && rd(s, ks + 7) == 110 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 115 && rd(s, ks + 10) == 99 && rd(s, ks + 11) == 104 && rd(s, ks + 12) == 101 && rd(s, ks + 13) == 100 && rd(s, ks + 14) == 117 && rd(s, ks + 15) == 108 && rd(s, ks + 16) == 101) ? 5 :
  (kl == 26 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 105 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 97 && rd(s, ks + 4) == 98 && rd(s, ks + 5) == 108 && rd(s, ks + 6) == 101 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 97 && rd(s, ks + 9) == 117 && rd(s, ks + 10) == 116 && rd(s, ks + 11) == 111 && rd(s, ks + 12) == 109 && rd(s, ks + 13) == 97 && rd(s, ks + 14) == 116 && rd(s, ks + 15) == 101 && rd(s, ks + 16) == 100 && rd(s, ks + 17) == 95 && rd(s, ks + 18) == 114 && rd(s, ks + 19) == 111 && rd(s, ks + 20) == 116 && rd(s, ks + 21) == 97 && rd(s, ks + 22) == 116 && rd(s, ks + 23) == 105 && rd(s, ks + 24) == 111 && rd(s, ks + 25) == 110) ? 6 :
  (kl == 21 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 114 && rd(s, ks + 3) == 118 && rd(s, ks + 4) == 105 && rd(s, ks + 5) == 99 && rd(s, ks + 6) == 101 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 97 && rd(s, ks + 9) == 99 && rd(s, ks + 10) == 99 && rd(s, ks + 11) == 111 && rd(s, ks + 12) == 117 && rd(s, ks + 13) == 110 && rd(s, ks + 14) == 116 && rd(s, ks + 15) == 95 && rd(s, ks + 16) == 101 && rd(s, ks + 17) == 109 && rd(s, ks + 18) == 97 && rd(s, ks + 19) == 105 && rd(s, ks + 20) == 108) ? 7 :
  (kl == 9 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 107 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 116 && rd(s, ks + 8) == 108) ? 8 :
  (kl == 13 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 107 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 109 && rd(s, ks + 7) == 97 && rd(s, ks + 8) == 120 && rd(s, ks + 9) == 95 && rd(s, ks + 10) == 116 && rd(s, ks + 11) == 116 && rd(s, ks + 12) == 108) ? 9 :
  (kl == 14 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 107 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 112 && rd(s, ks + 7) == 111 && rd(s, ks + 8) == 108 && rd(s, ks + 9) == 105 && rd(s, ks + 10) == 99 && rd(s, ks + 11) == 105 && rd(s, ks + 12) == 101 && rd(s, ks + 13) == 115) ? 10 :
  (kl == 17 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 107 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 98 && rd(s, ks + 7) == 111 && rd(s, ks + 8) == 117 && rd(s, ks + 9) == 110 && rd(s, ks + 10) == 100 && rd(s, ks + 11) == 95 && rd(s, ks + 12) == 99 && rd(s, ks + 13) == 105 && rd(s, ks + 14) == 100 && rd(s, ks + 15) == 114 && rd(s, ks + 16) == 115) ? 11 :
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
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 47) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 99) in
  let w19 = wr(w18, 19, 47) in
  let w20 = wr(w19, 20, 118) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 117) in
  let w23 = wr(w22, 23, 108) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 47) in
  let w26 = wr(w25, 26, 103) in
  let w27 = wr(w26, 27, 99) in
  let w28 = wr(w27, 28, 112) in
  let w29 = wr(w28, 29, 46) in
  let w30 = wr(w29, 30, 106) in
  let w31 = wr(w30, 31, 115) in
  let w32 = wr(w31, 32, 111) in
  let w33 = wr(w32, 33, 110) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 10) in
  let res = validate_buf(w35, 36) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 1, ok);

fn test_2(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 51) in
  let w15 = wr(w14, 15, 10) in
  let res = validate_buf(w15, 16) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 2, ok);

fn test_3(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 100) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 121) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 116) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 107) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 110) in
  let w14 = wr(w13, 14, 95) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 117) in
  let w17 = wr(w16, 17, 100) in
  let w18 = wr(w17, 18, 105) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 110) in
  let w21 = wr(w20, 21, 99) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 61) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 118) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 117) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 116) in
  let w32 = wr(w31, 32, 45) in
  let w33 = wr(w32, 33, 103) in
  let w34 = wr(w33, 34, 99) in
  let w35 = wr(w34, 35, 112) in
  let w36 = wr(w35, 36, 34) in
  let w37 = wr(w36, 37, 10) in
  let res = validate_buf(w37, 38) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 3, ok);

fn test_4(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 100) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 121) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 116) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 107) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 110) in
  let w14 = wr(w13, 14, 95) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 61) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 51) in
  let w22 = wr(w21, 22, 48) in
  let w23 = wr(w22, 23, 48) in
  let w24 = wr(w23, 24, 10) in
  let res = validate_buf(w24, 25) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 4, ok);

fn test_5(s:ints) -> ints =
  let w0 = wr(s, 0, 114) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 110) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 112) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 111) in
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 50) in
  let w20 = wr(w19, 20, 52) in
  let w21 = wr(w20, 21, 104) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 10) in
  let res = validate_buf(w23, 24) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 5, ok);

fn test_6(s:ints) -> ints =
  let w0 = wr(s, 0, 114) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 110) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 104) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 100) in
  let w14 = wr(w13, 14, 117) in
  let w15 = wr(w14, 15, 108) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 48) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 48) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 42) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 42) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 42) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 10) in
  let res = validate_buf(w31, 32) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 6, ok);

fn test_7(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 98) in
  let w5 = wr(w4, 5, 108) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 117) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 109) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 100) in
  let w17 = wr(w16, 17, 95) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 111) in
  let w25 = wr(w24, 25, 110) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 61) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 102) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 115) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 10) in
  let res = validate_buf(w34, 35) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 7, ok);

fn test_8(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 99) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 117) in
  let w13 = wr(w12, 13, 110) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 95) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 105) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 61) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 118) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 117) in
  let w28 = wr(w27, 28, 108) in
  let w29 = wr(w28, 29, 116) in
  let w30 = wr(w29, 30, 64) in
  let w31 = wr(w30, 31, 112) in
  let w32 = wr(w31, 32, 114) in
  let w33 = wr(w32, 33, 111) in
  let w34 = wr(w33, 34, 106) in
  let w35 = wr(w34, 35, 46) in
  let w36 = wr(w35, 36, 105) in
  let w37 = wr(w36, 37, 97) in
  let w38 = wr(w37, 38, 109) in
  let w39 = wr(w38, 39, 46) in
  let w40 = wr(w39, 40, 103) in
  let w41 = wr(w40, 41, 115) in
  let w42 = wr(w41, 42, 101) in
  let w43 = wr(w42, 43, 114) in
  let w44 = wr(w43, 44, 118) in
  let w45 = wr(w44, 45, 105) in
  let w46 = wr(w45, 46, 99) in
  let w47 = wr(w46, 47, 101) in
  let w48 = wr(w47, 48, 97) in
  let w49 = wr(w48, 49, 99) in
  let w50 = wr(w49, 50, 99) in
  let w51 = wr(w50, 51, 111) in
  let w52 = wr(w51, 52, 117) in
  let w53 = wr(w52, 53, 110) in
  let w54 = wr(w53, 54, 116) in
  let w55 = wr(w54, 55, 46) in
  let w56 = wr(w55, 56, 99) in
  let w57 = wr(w56, 57, 111) in
  let w58 = wr(w57, 58, 109) in
  let w59 = wr(w58, 59, 34) in
  let w60 = wr(w59, 60, 10) in
  let res = validate_buf(w60, 61) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 8, ok);

fn test_9(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 61) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 49) in
  let w14 = wr(w13, 14, 53) in
  let w15 = wr(w14, 15, 109) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 10) in
  let res = validate_buf(w17, 18) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 9, ok);

fn test_10(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 109) in
  let w7 = wr(w6, 7, 97) in
  let w8 = wr(w7, 8, 120) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 108) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 61) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 49) in
  let w18 = wr(w17, 18, 104) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 10) in
  let res = validate_buf(w20, 21) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 10, ok);

fn test_11(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 112) in
  let w7 = wr(w6, 7, 111) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 105) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 105) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 103) in
  let w19 = wr(w18, 19, 99) in
  let w20 = wr(w19, 20, 112) in
  let w21 = wr(w20, 21, 45) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 100) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 10) in
  let res = validate_buf(w27, 28) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 11, ok);

fn test_12(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 98) in
  let w7 = wr(w6, 7, 111) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 110) in
  let w10 = wr(w9, 10, 100) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 99) in
  let w13 = wr(w12, 13, 105) in
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 48) in
  let w23 = wr(w22, 23, 46) in
  let w24 = wr(w23, 24, 48) in
  let w25 = wr(w24, 25, 46) in
  let w26 = wr(w25, 26, 48) in
  let w27 = wr(w26, 27, 46) in
  let w28 = wr(w27, 28, 48) in
  let w29 = wr(w28, 29, 47) in
  let w30 = wr(w29, 30, 56) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 10) in
  let res = validate_buf(w32, 33) in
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
  let w8 = wr(w7, 8, 71) in
  let w9 = wr(w8, 9, 67) in
  let w10 = wr(w9, 10, 80) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 117) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 104) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 120) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 115) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 53) in
  let w32 = wr(w31, 32, 10) in
  let w33 = wr(w32, 33, 116) in
  let w34 = wr(w33, 34, 111) in
  let w35 = wr(w34, 35, 107) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 95) in
  let w39 = wr(w38, 39, 116) in
  let w40 = wr(w39, 40, 116) in
  let w41 = wr(w40, 41, 108) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 61) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 34) in
  let w46 = wr(w45, 46, 49) in
  let w47 = wr(w46, 47, 48) in
  let w48 = wr(w47, 48, 109) in
  let w49 = wr(w48, 49, 34) in
  let w50 = wr(w49, 50, 10) in
  let res = validate_buf(w50, 51) in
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
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 111) in
  let w25 = wr(w24, 25, 110) in
  let w26 = wr(w25, 26, 95) in
  let w27 = wr(w26, 27, 112) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 114) in
  let w30 = wr(w29, 30, 105) in
  let w31 = wr(w30, 31, 111) in
  let w32 = wr(w31, 32, 100) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 61) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 34) in
  let w37 = wr(w36, 37, 49) in
  let w38 = wr(w37, 38, 50) in
  let w39 = wr(w38, 39, 104) in
  let w40 = wr(w39, 40, 34) in
  let w41 = wr(w40, 41, 13) in
  let w42 = wr(w41, 42, 10) in
  let w43 = wr(w42, 43, 116) in
  let w44 = wr(w43, 44, 111) in
  let w45 = wr(w44, 45, 107) in
  let w46 = wr(w45, 46, 101) in
  let w47 = wr(w46, 47, 110) in
  let w48 = wr(w47, 48, 95) in
  let w49 = wr(w48, 49, 109) in
  let w50 = wr(w49, 50, 97) in
  let w51 = wr(w50, 51, 120) in
  let w52 = wr(w51, 52, 95) in
  let w53 = wr(w52, 53, 116) in
  let w54 = wr(w53, 54, 116) in
  let w55 = wr(w54, 55, 108) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 61) in
  let w58 = wr(w57, 58, 32) in
  let w59 = wr(w58, 59, 34) in
  let w60 = wr(w59, 60, 50) in
  let w61 = wr(w60, 61, 104) in
  let w62 = wr(w61, 62, 34) in
  let w63 = wr(w62, 63, 13) in
  let w64 = wr(w63, 64, 10) in
  let res = validate_buf(w64, 65) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 14, ok);

fn test_15(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 92) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 98) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 13) in
  let w21 = wr(w20, 21, 10) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 97) in
  let w26 = wr(w25, 26, 98) in
  let w27 = wr(w26, 27, 108) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 95) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 117) in
  let w32 = wr(w31, 32, 116) in
  let w33 = wr(w32, 33, 111) in
  let w34 = wr(w33, 34, 109) in
  let w35 = wr(w34, 35, 97) in
  let w36 = wr(w35, 36, 116) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 100) in
  let w39 = wr(w38, 39, 95) in
  let w40 = wr(w39, 40, 114) in
  let w41 = wr(w40, 41, 111) in
  let w42 = wr(w41, 42, 116) in
  let w43 = wr(w42, 43, 97) in
  let w44 = wr(w43, 44, 116) in
  let w45 = wr(w44, 45, 105) in
  let w46 = wr(w45, 46, 111) in
  let w47 = wr(w46, 47, 110) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 61) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 116) in
  let w52 = wr(w51, 52, 114) in
  let w53 = wr(w52, 53, 117) in
  let w54 = wr(w53, 54, 101) in
  let w55 = wr(w54, 55, 13) in
  let w56 = wr(w55, 56, 10) in
  let res = validate_buf(w56, 57) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 15, ok);

fn test_16(s:ints) -> ints =
  let w0 = wr(s, 0, 32) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 9) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 111) in
  let w6 = wr(w5, 6, 107) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 110) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 112) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 108) in
  let w13 = wr(w12, 13, 105) in
  let w14 = wr(w13, 14, 99) in
  let w15 = wr(w14, 15, 105) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 61) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 118) in
  let w24 = wr(w23, 24, 99) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 10) in
  let w27 = wr(w26, 27, 9) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 111) in
  let w30 = wr(w29, 30, 107) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 110) in
  let w33 = wr(w32, 33, 95) in
  let w34 = wr(w33, 34, 98) in
  let w35 = wr(w34, 35, 111) in
  let w36 = wr(w35, 36, 117) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 100) in
  let w39 = wr(w38, 39, 95) in
  let w40 = wr(w39, 40, 99) in
  let w41 = wr(w40, 41, 105) in
  let w42 = wr(w41, 42, 100) in
  let w43 = wr(w42, 43, 114) in
  let w44 = wr(w43, 44, 115) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 61) in
  let w47 = wr(w46, 47, 32) in
  let w48 = wr(w47, 48, 34) in
  let w49 = wr(w48, 49, 49) in
  let w50 = wr(w49, 50, 48) in
  let w51 = wr(w50, 51, 46) in
  let w52 = wr(w51, 52, 49) in
  let w53 = wr(w52, 53, 46) in
  let w54 = wr(w53, 54, 48) in
  let w55 = wr(w54, 55, 46) in
  let w56 = wr(w55, 56, 48) in
  let w57 = wr(w56, 57, 47) in
  let w58 = wr(w57, 58, 49) in
  let w59 = wr(w58, 59, 54) in
  let w60 = wr(w59, 60, 34) in
  let w61 = wr(w60, 61, 10) in
  let res = validate_buf(w61, 62) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 16, ok);

fn test_17(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 99) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 109) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 120) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 50) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 105) in
  let w35 = wr(w34, 35, 100) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 116) in
  let w39 = wr(w38, 39, 105) in
  let w40 = wr(w39, 40, 116) in
  let w41 = wr(w40, 41, 121) in
  let w42 = wr(w41, 42, 95) in
  let w43 = wr(w42, 43, 116) in
  let w44 = wr(w43, 44, 111) in
  let w45 = wr(w44, 45, 107) in
  let w46 = wr(w45, 46, 101) in
  let w47 = wr(w46, 47, 110) in
  let w48 = wr(w47, 48, 95) in
  let w49 = wr(w48, 49, 97) in
  let w50 = wr(w49, 50, 117) in
  let w51 = wr(w50, 51, 100) in
  let w52 = wr(w51, 52, 105) in
  let w53 = wr(w52, 53, 101) in
  let w54 = wr(w53, 54, 110) in
  let w55 = wr(w54, 55, 99) in
  let w56 = wr(w55, 56, 101) in
  let w57 = wr(w56, 57, 32) in
  let w58 = wr(w57, 58, 61) in
  let w59 = wr(w58, 59, 32) in
  let w60 = wr(w59, 60, 34) in
  let w61 = wr(w60, 61, 97) in
  let w62 = wr(w61, 62, 34) in
  let w63 = wr(w62, 63, 10) in
  let w64 = wr(w63, 64, 105) in
  let w65 = wr(w64, 65, 100) in
  let w66 = wr(w65, 66, 101) in
  let w67 = wr(w66, 67, 110) in
  let w68 = wr(w67, 68, 116) in
  let w69 = wr(w68, 69, 105) in
  let w70 = wr(w69, 70, 116) in
  let w71 = wr(w70, 71, 121) in
  let w72 = wr(w71, 72, 95) in
  let w73 = wr(w72, 73, 116) in
  let w74 = wr(w73, 74, 111) in
  let w75 = wr(w74, 75, 107) in
  let w76 = wr(w75, 76, 101) in
  let w77 = wr(w76, 77, 110) in
  let w78 = wr(w77, 78, 95) in
  let w79 = wr(w78, 79, 116) in
  let w80 = wr(w79, 80, 116) in
  let w81 = wr(w80, 81, 108) in
  let w82 = wr(w81, 82, 32) in
  let w83 = wr(w82, 83, 61) in
  let w84 = wr(w83, 84, 32) in
  let w85 = wr(w84, 85, 54) in
  let w86 = wr(w85, 86, 48) in
  let w87 = wr(w86, 87, 10) in
  let w88 = wr(w87, 88, 114) in
  let w89 = wr(w88, 89, 111) in
  let w90 = wr(w89, 90, 116) in
  let w91 = wr(w90, 91, 97) in
  let w92 = wr(w91, 92, 116) in
  let w93 = wr(w92, 93, 105) in
  let w94 = wr(w93, 94, 111) in
  let w95 = wr(w94, 95, 110) in
  let w96 = wr(w95, 96, 95) in
  let w97 = wr(w96, 97, 112) in
  let w98 = wr(w97, 98, 101) in
  let w99 = wr(w98, 99, 114) in
  let w100 = wr(w99, 100, 105) in
  let w101 = wr(w100, 101, 111) in
  let w102 = wr(w101, 102, 100) in
  let w103 = wr(w102, 103, 32) in
  let w104 = wr(w103, 104, 61) in
  let w105 = wr(w104, 105, 32) in
  let w106 = wr(w105, 106, 34) in
  let w107 = wr(w106, 107, 49) in
  let w108 = wr(w107, 108, 104) in
  let w109 = wr(w108, 109, 34) in
  let w110 = wr(w109, 110, 10) in
  let w111 = wr(w110, 111, 114) in
  let w112 = wr(w111, 112, 111) in
  let w113 = wr(w112, 113, 116) in
  let w114 = wr(w113, 114, 97) in
  let w115 = wr(w114, 115, 116) in
  let w116 = wr(w115, 116, 105) in
  let w117 = wr(w116, 117, 111) in
  let w118 = wr(w117, 118, 110) in
  let w119 = wr(w118, 119, 95) in
  let w120 = wr(w119, 120, 115) in
  let w121 = wr(w120, 121, 99) in
  let w122 = wr(w121, 122, 104) in
  let w123 = wr(w122, 123, 101) in
  let w124 = wr(w123, 124, 100) in
  let w125 = wr(w124, 125, 117) in
  let w126 = wr(w125, 126, 108) in
  let w127 = wr(w126, 127, 101) in
  let w128 = wr(w127, 128, 32) in
  let w129 = wr(w128, 129, 61) in
  let w130 = wr(w129, 130, 32) in
  let w131 = wr(w130, 131, 34) in
  let w132 = wr(w131, 132, 48) in
  let w133 = wr(w132, 133, 32) in
  let w134 = wr(w133, 134, 42) in
  let w135 = wr(w134, 135, 32) in
  let w136 = wr(w135, 136, 42) in
  let w137 = wr(w136, 137, 32) in
  let w138 = wr(w137, 138, 42) in
  let w139 = wr(w138, 139, 32) in
  let w140 = wr(w139, 140, 42) in
  let w141 = wr(w140, 141, 34) in
  let w142 = wr(w141, 142, 10) in
  let res = validate_buf(w142, 143) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 17, ok);

fn test_18(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 98) in
  let w5 = wr(w4, 5, 108) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 117) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 109) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 100) in
  let w17 = wr(w16, 17, 95) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 111) in
  let w25 = wr(w24, 25, 110) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 61) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 102) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 115) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 10) in
  let w35 = wr(w34, 35, 115) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 114) in
  let w38 = wr(w37, 38, 118) in
  let w39 = wr(w38, 39, 105) in
  let w40 = wr(w39, 40, 99) in
  let w41 = wr(w40, 41, 101) in
  let w42 = wr(w41, 42, 95) in
  let w43 = wr(w42, 43, 97) in
  let w44 = wr(w43, 44, 99) in
  let w45 = wr(w44, 45, 99) in
  let w46 = wr(w45, 46, 111) in
  let w47 = wr(w46, 47, 117) in
  let w48 = wr(w47, 48, 110) in
  let w49 = wr(w48, 49, 116) in
  let w50 = wr(w49, 50, 95) in
  let w51 = wr(w50, 51, 101) in
  let w52 = wr(w51, 52, 109) in
  let w53 = wr(w52, 53, 97) in
  let w54 = wr(w53, 54, 105) in
  let w55 = wr(w54, 55, 108) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 61) in
  let w58 = wr(w57, 58, 32) in
  let w59 = wr(w58, 59, 34) in
  let w60 = wr(w59, 60, 115) in
  let w61 = wr(w60, 61, 97) in
  let w62 = wr(w61, 62, 64) in
  let w63 = wr(w62, 63, 112) in
  let w64 = wr(w63, 64, 34) in
  let w65 = wr(w64, 65, 10) in
  let w66 = wr(w65, 66, 116) in
  let w67 = wr(w66, 67, 111) in
  let w68 = wr(w67, 68, 107) in
  let w69 = wr(w68, 69, 101) in
  let w70 = wr(w69, 70, 110) in
  let w71 = wr(w70, 71, 95) in
  let w72 = wr(w71, 72, 116) in
  let w73 = wr(w72, 73, 116) in
  let w74 = wr(w73, 74, 108) in
  let w75 = wr(w74, 75, 32) in
  let w76 = wr(w75, 76, 61) in
  let w77 = wr(w76, 77, 32) in
  let w78 = wr(w77, 78, 34) in
  let w79 = wr(w78, 79, 53) in
  let w80 = wr(w79, 80, 109) in
  let w81 = wr(w80, 81, 34) in
  let w82 = wr(w81, 82, 10) in
  let w83 = wr(w82, 83, 116) in
  let w84 = wr(w83, 84, 111) in
  let w85 = wr(w84, 85, 107) in
  let w86 = wr(w85, 86, 101) in
  let w87 = wr(w86, 87, 110) in
  let w88 = wr(w87, 88, 95) in
  let w89 = wr(w88, 89, 109) in
  let w90 = wr(w89, 90, 97) in
  let w91 = wr(w90, 91, 120) in
  let w92 = wr(w91, 92, 95) in
  let w93 = wr(w92, 93, 116) in
  let w94 = wr(w93, 94, 116) in
  let w95 = wr(w94, 95, 108) in
  let w96 = wr(w95, 96, 32) in
  let w97 = wr(w96, 97, 61) in
  let w98 = wr(w97, 98, 32) in
  let w99 = wr(w98, 99, 34) in
  let w100 = wr(w99, 100, 49) in
  let w101 = wr(w100, 101, 104) in
  let w102 = wr(w101, 102, 34) in
  let w103 = wr(w102, 103, 10) in
  let w104 = wr(w103, 104, 116) in
  let w105 = wr(w104, 105, 111) in
  let w106 = wr(w105, 106, 107) in
  let w107 = wr(w106, 107, 101) in
  let w108 = wr(w107, 108, 110) in
  let w109 = wr(w108, 109, 95) in
  let w110 = wr(w109, 110, 112) in
  let w111 = wr(w110, 111, 111) in
  let w112 = wr(w111, 112, 108) in
  let w113 = wr(w112, 113, 105) in
  let w114 = wr(w113, 114, 99) in
  let w115 = wr(w114, 115, 105) in
  let w116 = wr(w115, 116, 101) in
  let w117 = wr(w116, 117, 115) in
  let w118 = wr(w117, 118, 32) in
  let w119 = wr(w118, 119, 61) in
  let w120 = wr(w119, 120, 32) in
  let w121 = wr(w120, 121, 34) in
  let w122 = wr(w121, 122, 112) in
  let w123 = wr(w122, 123, 34) in
  let w124 = wr(w123, 124, 10) in
  let w125 = wr(w124, 125, 116) in
  let w126 = wr(w125, 126, 111) in
  let w127 = wr(w126, 127, 107) in
  let w128 = wr(w127, 128, 101) in
  let w129 = wr(w128, 129, 110) in
  let w130 = wr(w129, 130, 95) in
  let w131 = wr(w130, 131, 98) in
  let w132 = wr(w131, 132, 111) in
  let w133 = wr(w132, 133, 117) in
  let w134 = wr(w133, 134, 110) in
  let w135 = wr(w134, 135, 100) in
  let w136 = wr(w135, 136, 95) in
  let w137 = wr(w136, 137, 99) in
  let w138 = wr(w137, 138, 105) in
  let w139 = wr(w138, 139, 100) in
  let w140 = wr(w139, 140, 114) in
  let w141 = wr(w140, 141, 115) in
  let w142 = wr(w141, 142, 32) in
  let w143 = wr(w142, 143, 61) in
  let w144 = wr(w143, 144, 32) in
  let w145 = wr(w144, 145, 34) in
  let w146 = wr(w145, 146, 49) in
  let w147 = wr(w146, 147, 48) in
  let w148 = wr(w147, 148, 46) in
  let w149 = wr(w148, 149, 48) in
  let w150 = wr(w149, 150, 46) in
  let w151 = wr(w150, 151, 48) in
  let w152 = wr(w151, 152, 46) in
  let w153 = wr(w152, 153, 48) in
  let w154 = wr(w153, 154, 47) in
  let w155 = wr(w154, 155, 56) in
  let w156 = wr(w155, 156, 34) in
  let w157 = wr(w156, 157, 10) in
  let res = validate_buf(w157, 158) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 18, ok);

fn test_19(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 99) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 109) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 120) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 50) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 105) in
  let w35 = wr(w34, 35, 100) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 116) in
  let w39 = wr(w38, 39, 105) in
  let w40 = wr(w39, 40, 116) in
  let w41 = wr(w40, 41, 121) in
  let w42 = wr(w41, 42, 95) in
  let w43 = wr(w42, 43, 116) in
  let w44 = wr(w43, 44, 111) in
  let w45 = wr(w44, 45, 107) in
  let w46 = wr(w45, 46, 101) in
  let w47 = wr(w46, 47, 110) in
  let w48 = wr(w47, 48, 95) in
  let w49 = wr(w48, 49, 97) in
  let w50 = wr(w49, 50, 117) in
  let w51 = wr(w50, 51, 100) in
  let w52 = wr(w51, 52, 105) in
  let w53 = wr(w52, 53, 101) in
  let w54 = wr(w53, 54, 110) in
  let w55 = wr(w54, 55, 99) in
  let w56 = wr(w55, 56, 101) in
  let w57 = wr(w56, 57, 32) in
  let w58 = wr(w57, 58, 61) in
  let w59 = wr(w58, 59, 32) in
  let w60 = wr(w59, 60, 34) in
  let w61 = wr(w60, 61, 97) in
  let w62 = wr(w61, 62, 34) in
  let w63 = wr(w62, 63, 10) in
  let w64 = wr(w63, 64, 105) in
  let w65 = wr(w64, 65, 100) in
  let w66 = wr(w65, 66, 101) in
  let w67 = wr(w66, 67, 110) in
  let w68 = wr(w67, 68, 116) in
  let w69 = wr(w68, 69, 105) in
  let w70 = wr(w69, 70, 116) in
  let w71 = wr(w70, 71, 121) in
  let w72 = wr(w71, 72, 95) in
  let w73 = wr(w72, 73, 116) in
  let w74 = wr(w73, 74, 111) in
  let w75 = wr(w74, 75, 107) in
  let w76 = wr(w75, 76, 101) in
  let w77 = wr(w76, 77, 110) in
  let w78 = wr(w77, 78, 95) in
  let w79 = wr(w78, 79, 116) in
  let w80 = wr(w79, 80, 116) in
  let w81 = wr(w80, 81, 108) in
  let w82 = wr(w81, 82, 32) in
  let w83 = wr(w82, 83, 61) in
  let w84 = wr(w83, 84, 32) in
  let w85 = wr(w84, 85, 54) in
  let w86 = wr(w85, 86, 48) in
  let w87 = wr(w86, 87, 10) in
  let w88 = wr(w87, 88, 114) in
  let w89 = wr(w88, 89, 111) in
  let w90 = wr(w89, 90, 116) in
  let w91 = wr(w90, 91, 97) in
  let w92 = wr(w91, 92, 116) in
  let w93 = wr(w92, 93, 105) in
  let w94 = wr(w93, 94, 111) in
  let w95 = wr(w94, 95, 110) in
  let w96 = wr(w95, 96, 95) in
  let w97 = wr(w96, 97, 112) in
  let w98 = wr(w97, 98, 101) in
  let w99 = wr(w98, 99, 114) in
  let w100 = wr(w99, 100, 105) in
  let w101 = wr(w100, 101, 111) in
  let w102 = wr(w101, 102, 100) in
  let w103 = wr(w102, 103, 32) in
  let w104 = wr(w103, 104, 61) in
  let w105 = wr(w104, 105, 32) in
  let w106 = wr(w105, 106, 34) in
  let w107 = wr(w106, 107, 49) in
  let w108 = wr(w107, 108, 104) in
  let w109 = wr(w108, 109, 34) in
  let w110 = wr(w109, 110, 10) in
  let w111 = wr(w110, 111, 114) in
  let w112 = wr(w111, 112, 111) in
  let w113 = wr(w112, 113, 116) in
  let w114 = wr(w113, 114, 97) in
  let w115 = wr(w114, 115, 116) in
  let w116 = wr(w115, 116, 105) in
  let w117 = wr(w116, 117, 111) in
  let w118 = wr(w117, 118, 110) in
  let w119 = wr(w118, 119, 95) in
  let w120 = wr(w119, 120, 115) in
  let w121 = wr(w120, 121, 99) in
  let w122 = wr(w121, 122, 104) in
  let w123 = wr(w122, 123, 101) in
  let w124 = wr(w123, 124, 100) in
  let w125 = wr(w124, 125, 117) in
  let w126 = wr(w125, 126, 108) in
  let w127 = wr(w126, 127, 101) in
  let w128 = wr(w127, 128, 32) in
  let w129 = wr(w128, 129, 61) in
  let w130 = wr(w129, 130, 32) in
  let w131 = wr(w130, 131, 34) in
  let w132 = wr(w131, 132, 48) in
  let w133 = wr(w132, 133, 32) in
  let w134 = wr(w133, 134, 42) in
  let w135 = wr(w134, 135, 32) in
  let w136 = wr(w135, 136, 42) in
  let w137 = wr(w136, 137, 32) in
  let w138 = wr(w137, 138, 42) in
  let w139 = wr(w138, 139, 32) in
  let w140 = wr(w139, 140, 42) in
  let w141 = wr(w140, 141, 34) in
  let w142 = wr(w141, 142, 10) in
  let w143 = wr(w142, 143, 100) in
  let w144 = wr(w143, 144, 105) in
  let w145 = wr(w144, 145, 115) in
  let w146 = wr(w145, 146, 97) in
  let w147 = wr(w146, 147, 98) in
  let w148 = wr(w147, 148, 108) in
  let w149 = wr(w148, 149, 101) in
  let w150 = wr(w149, 150, 95) in
  let w151 = wr(w150, 151, 97) in
  let w152 = wr(w151, 152, 117) in
  let w153 = wr(w152, 153, 116) in
  let w154 = wr(w153, 154, 111) in
  let w155 = wr(w154, 155, 109) in
  let w156 = wr(w155, 156, 97) in
  let w157 = wr(w156, 157, 116) in
  let w158 = wr(w157, 158, 101) in
  let w159 = wr(w158, 159, 100) in
  let w160 = wr(w159, 160, 95) in
  let w161 = wr(w160, 161, 114) in
  let w162 = wr(w161, 162, 111) in
  let w163 = wr(w162, 163, 116) in
  let w164 = wr(w163, 164, 97) in
  let w165 = wr(w164, 165, 116) in
  let w166 = wr(w165, 166, 105) in
  let w167 = wr(w166, 167, 111) in
  let w168 = wr(w167, 168, 110) in
  let w169 = wr(w168, 169, 32) in
  let w170 = wr(w169, 170, 61) in
  let w171 = wr(w170, 171, 32) in
  let w172 = wr(w171, 172, 102) in
  let w173 = wr(w172, 173, 97) in
  let w174 = wr(w173, 174, 108) in
  let w175 = wr(w174, 175, 115) in
  let w176 = wr(w175, 176, 101) in
  let w177 = wr(w176, 177, 10) in
  let w178 = wr(w177, 178, 115) in
  let w179 = wr(w178, 179, 101) in
  let w180 = wr(w179, 180, 114) in
  let w181 = wr(w180, 181, 118) in
  let w182 = wr(w181, 182, 105) in
  let w183 = wr(w182, 183, 99) in
  let w184 = wr(w183, 184, 101) in
  let w185 = wr(w184, 185, 95) in
  let w186 = wr(w185, 186, 97) in
  let w187 = wr(w186, 187, 99) in
  let w188 = wr(w187, 188, 99) in
  let w189 = wr(w188, 189, 111) in
  let w190 = wr(w189, 190, 117) in
  let w191 = wr(w190, 191, 110) in
  let w192 = wr(w191, 192, 116) in
  let w193 = wr(w192, 193, 95) in
  let w194 = wr(w193, 194, 101) in
  let w195 = wr(w194, 195, 109) in
  let w196 = wr(w195, 196, 97) in
  let w197 = wr(w196, 197, 105) in
  let w198 = wr(w197, 198, 108) in
  let w199 = wr(w198, 199, 32) in
  let w200 = wr(w199, 200, 61) in
  let w201 = wr(w200, 201, 32) in
  let w202 = wr(w201, 202, 34) in
  let w203 = wr(w202, 203, 115) in
  let w204 = wr(w203, 204, 97) in
  let w205 = wr(w204, 205, 64) in
  let w206 = wr(w205, 206, 112) in
  let w207 = wr(w206, 207, 34) in
  let w208 = wr(w207, 208, 10) in
  let w209 = wr(w208, 209, 116) in
  let w210 = wr(w209, 210, 111) in
  let w211 = wr(w210, 211, 107) in
  let w212 = wr(w211, 212, 101) in
  let w213 = wr(w212, 213, 110) in
  let w214 = wr(w213, 214, 95) in
  let w215 = wr(w214, 215, 116) in
  let w216 = wr(w215, 216, 116) in
  let w217 = wr(w216, 217, 108) in
  let w218 = wr(w217, 218, 32) in
  let w219 = wr(w218, 219, 61) in
  let w220 = wr(w219, 220, 32) in
  let w221 = wr(w220, 221, 34) in
  let w222 = wr(w221, 222, 53) in
  let w223 = wr(w222, 223, 109) in
  let w224 = wr(w223, 224, 34) in
  let w225 = wr(w224, 225, 10) in
  let w226 = wr(w225, 226, 116) in
  let w227 = wr(w226, 227, 111) in
  let w228 = wr(w227, 228, 107) in
  let w229 = wr(w228, 229, 101) in
  let w230 = wr(w229, 230, 110) in
  let w231 = wr(w230, 231, 95) in
  let w232 = wr(w231, 232, 109) in
  let w233 = wr(w232, 233, 97) in
  let w234 = wr(w233, 234, 120) in
  let w235 = wr(w234, 235, 95) in
  let w236 = wr(w235, 236, 116) in
  let w237 = wr(w236, 237, 116) in
  let w238 = wr(w237, 238, 108) in
  let w239 = wr(w238, 239, 32) in
  let w240 = wr(w239, 240, 61) in
  let w241 = wr(w240, 241, 32) in
  let w242 = wr(w241, 242, 34) in
  let w243 = wr(w242, 243, 49) in
  let w244 = wr(w243, 244, 104) in
  let w245 = wr(w244, 245, 34) in
  let w246 = wr(w245, 246, 10) in
  let w247 = wr(w246, 247, 116) in
  let w248 = wr(w247, 248, 111) in
  let w249 = wr(w248, 249, 107) in
  let w250 = wr(w249, 250, 101) in
  let w251 = wr(w250, 251, 110) in
  let w252 = wr(w251, 252, 95) in
  let w253 = wr(w252, 253, 112) in
  let w254 = wr(w253, 254, 111) in
  let w255 = wr(w254, 255, 108) in
  let w256 = wr(w255, 256, 105) in
  let w257 = wr(w256, 257, 99) in
  let w258 = wr(w257, 258, 105) in
  let w259 = wr(w258, 259, 101) in
  let w260 = wr(w259, 260, 115) in
  let w261 = wr(w260, 261, 32) in
  let w262 = wr(w261, 262, 61) in
  let w263 = wr(w262, 263, 32) in
  let w264 = wr(w263, 264, 34) in
  let w265 = wr(w264, 265, 112) in
  let w266 = wr(w265, 266, 34) in
  let w267 = wr(w266, 267, 10) in
  let w268 = wr(w267, 268, 116) in
  let w269 = wr(w268, 269, 111) in
  let w270 = wr(w269, 270, 107) in
  let w271 = wr(w270, 271, 101) in
  let w272 = wr(w271, 272, 110) in
  let w273 = wr(w272, 273, 95) in
  let w274 = wr(w273, 274, 98) in
  let w275 = wr(w274, 275, 111) in
  let w276 = wr(w275, 276, 117) in
  let w277 = wr(w276, 277, 110) in
  let w278 = wr(w277, 278, 100) in
  let w279 = wr(w278, 279, 95) in
  let w280 = wr(w279, 280, 99) in
  let w281 = wr(w280, 281, 105) in
  let w282 = wr(w281, 282, 100) in
  let w283 = wr(w282, 283, 114) in
  let w284 = wr(w283, 284, 115) in
  let w285 = wr(w284, 285, 32) in
  let w286 = wr(w285, 286, 61) in
  let w287 = wr(w286, 287, 32) in
  let w288 = wr(w287, 288, 34) in
  let w289 = wr(w288, 289, 49) in
  let w290 = wr(w289, 290, 48) in
  let w291 = wr(w290, 291, 46) in
  let w292 = wr(w291, 292, 48) in
  let w293 = wr(w292, 293, 46) in
  let w294 = wr(w293, 294, 48) in
  let w295 = wr(w294, 295, 46) in
  let w296 = wr(w295, 296, 48) in
  let w297 = wr(w296, 297, 47) in
  let w298 = wr(w297, 298, 56) in
  let w299 = wr(w298, 299, 34) in
  let w300 = wr(w299, 300, 10) in
  let res = validate_buf(w300, 301) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 19, ok);

fn test_20(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 61) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 50) in
  let w14 = wr(w13, 14, 48) in
  let w15 = wr(w14, 15, 109) in
  let w16 = wr(w15, 16, 34) in
  let res = validate_buf(w16, 17) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 20, ok);

fn test_21(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 48) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 35) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 110) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 115) in
  let w28 = wr(w27, 28, 10) in
  let res = validate_buf(w28, 29) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 21, ok);

fn test_22(s:ints) -> ints =
  let w0 = wr(s, 0, 114) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 110) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 112) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 111) in
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 54) in
  let w20 = wr(w19, 20, 104) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 47) in
  let w24 = wr(w23, 24, 47) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 114) in
  let w27 = wr(w26, 27, 111) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 10) in
  let res = validate_buf(w29, 30) in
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
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 99) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 100) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 110) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 108) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 98) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 10) in
  let res = validate_buf(w35, 36) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 24, ok);

fn test_25(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 114) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 49) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 109) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 120) in
  let w19 = wr(w18, 19, 95) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 114) in
  let w24 = wr(w23, 24, 105) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 115) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 61) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 50) in
  let w31 = wr(w30, 31, 10) in
  let res = validate_buf(w31, 32) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 25, ok);

fn test_26(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 100) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 121) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 116) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 107) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 110) in
  let w14 = wr(w13, 14, 95) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 117) in
  let w17 = wr(w16, 17, 100) in
  let w18 = wr(w17, 18, 105) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 110) in
  let w21 = wr(w20, 21, 99) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 61) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 10) in
  let w30 = wr(w29, 30, 105) in
  let w31 = wr(w30, 31, 100) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 110) in
  let w34 = wr(w33, 34, 116) in
  let w35 = wr(w34, 35, 105) in
  let w36 = wr(w35, 36, 116) in
  let w37 = wr(w36, 37, 121) in
  let w38 = wr(w37, 38, 95) in
  let w39 = wr(w38, 39, 116) in
  let w40 = wr(w39, 40, 111) in
  let w41 = wr(w40, 41, 107) in
  let w42 = wr(w41, 42, 101) in
  let w43 = wr(w42, 43, 110) in
  let w44 = wr(w43, 44, 95) in
  let w45 = wr(w44, 45, 97) in
  let w46 = wr(w45, 46, 117) in
  let w47 = wr(w46, 47, 100) in
  let w48 = wr(w47, 48, 105) in
  let w49 = wr(w48, 49, 101) in
  let w50 = wr(w49, 50, 110) in
  let w51 = wr(w50, 51, 99) in
  let w52 = wr(w51, 52, 101) in
  let w53 = wr(w52, 53, 32) in
  let w54 = wr(w53, 54, 61) in
  let w55 = wr(w54, 55, 32) in
  let w56 = wr(w55, 56, 34) in
  let w57 = wr(w56, 57, 98) in
  let w58 = wr(w57, 58, 34) in
  let w59 = wr(w58, 59, 10) in
  let res = validate_buf(w59, 60) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 26, ok);

fn test_27(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 100) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 121) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 116) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 107) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 110) in
  let w14 = wr(w13, 14, 95) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 61) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 48) in
  let w23 = wr(w22, 23, 10) in
  let w24 = wr(w23, 24, 105) in
  let w25 = wr(w24, 25, 100) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 110) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 105) in
  let w30 = wr(w29, 30, 116) in
  let w31 = wr(w30, 31, 121) in
  let w32 = wr(w31, 32, 95) in
  let w33 = wr(w32, 33, 116) in
  let w34 = wr(w33, 34, 111) in
  let w35 = wr(w34, 35, 107) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 95) in
  let w39 = wr(w38, 39, 116) in
  let w40 = wr(w39, 40, 116) in
  let w41 = wr(w40, 41, 108) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 61) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 50) in
  let w46 = wr(w45, 46, 48) in
  let w47 = wr(w46, 47, 10) in
  let res = validate_buf(w47, 48) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 27, ok);

fn test_28(s:ints) -> ints =
  let w0 = wr(s, 0, 114) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 110) in
  let w8 = wr(w7, 8, 95) in
  let w9 = wr(w8, 9, 112) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 111) in
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 49) in
  let w20 = wr(w19, 20, 104) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 10) in
  let w23 = wr(w22, 23, 114) in
  let w24 = wr(w23, 24, 111) in
  let w25 = wr(w24, 25, 116) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 105) in
  let w29 = wr(w28, 29, 111) in
  let w30 = wr(w29, 30, 110) in
  let w31 = wr(w30, 31, 95) in
  let w32 = wr(w31, 32, 112) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 114) in
  let w35 = wr(w34, 35, 105) in
  let w36 = wr(w35, 36, 111) in
  let w37 = wr(w36, 37, 100) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 61) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 34) in
  let w42 = wr(w41, 42, 50) in
  let w43 = wr(w42, 43, 104) in
  let w44 = wr(w43, 44, 34) in
  let w45 = wr(w44, 45, 10) in
  let res = validate_buf(w45, 46) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 28, ok);

fn test_29(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 99) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 117) in
  let w13 = wr(w12, 13, 110) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 95) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 105) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 61) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 97) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 10) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 114) in
  let w31 = wr(w30, 31, 118) in
  let w32 = wr(w31, 32, 105) in
  let w33 = wr(w32, 33, 99) in
  let w34 = wr(w33, 34, 101) in
  let w35 = wr(w34, 35, 95) in
  let w36 = wr(w35, 36, 97) in
  let w37 = wr(w36, 37, 99) in
  let w38 = wr(w37, 38, 99) in
  let w39 = wr(w38, 39, 111) in
  let w40 = wr(w39, 40, 117) in
  let w41 = wr(w40, 41, 110) in
  let w42 = wr(w41, 42, 116) in
  let w43 = wr(w42, 43, 95) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 109) in
  let w46 = wr(w45, 46, 97) in
  let w47 = wr(w46, 47, 105) in
  let w48 = wr(w47, 48, 108) in
  let w49 = wr(w48, 49, 32) in
  let w50 = wr(w49, 50, 61) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 34) in
  let w53 = wr(w52, 53, 98) in
  let w54 = wr(w53, 54, 34) in
  let w55 = wr(w54, 55, 10) in
  let res = validate_buf(w55, 56) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 29, ok);

fn test_30(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 61) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 53) in
  let w14 = wr(w13, 14, 109) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 107) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 110) in
  let w22 = wr(w21, 22, 95) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 108) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 61) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 34) in
  let w30 = wr(w29, 30, 49) in
  let w31 = wr(w30, 31, 48) in
  let w32 = wr(w31, 32, 109) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 10) in
  let res = validate_buf(w34, 35) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 30, ok);

fn test_31(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 112) in
  let w7 = wr(w6, 7, 111) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 105) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 105) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 61) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 34) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 10) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 111) in
  let w23 = wr(w22, 23, 107) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 110) in
  let w26 = wr(w25, 26, 95) in
  let w27 = wr(w26, 27, 112) in
  let w28 = wr(w27, 28, 111) in
  let w29 = wr(w28, 29, 108) in
  let w30 = wr(w29, 30, 105) in
  let w31 = wr(w30, 31, 99) in
  let w32 = wr(w31, 32, 105) in
  let w33 = wr(w32, 33, 101) in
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
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 106) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 105) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 109) in
  let w15 = wr(w14, 15, 121) in
  let w16 = wr(w15, 16, 45) in
  let w17 = wr(w16, 17, 112) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 106) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 10) in
  let res = validate_buf(w22, 23) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 33, ok);

fn test_34(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 123) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 98) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 10) in
  let w24 = wr(w23, 24, 125) in
  let w25 = wr(w24, 25, 10) in
  let res = validate_buf(w25, 26) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 34, ok);

fn test_35(s:ints) -> ints =
  let w0 = wr(s, 0, 103) in
  let w1 = wr(w0, 1, 99) in
  let w2 = wr(w1, 2, 112) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 123) in
  let w5 = wr(w4, 5, 10) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 120) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 105) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 61) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 49) in
  let w23 = wr(w22, 23, 10) in
  let w24 = wr(w23, 24, 125) in
  let w25 = wr(w24, 25, 10) in
  let res = validate_buf(w25, 26) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 35, ok);

fn test_36(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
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
  record_test(res, 36, ok);

fn test_37(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 61) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 53) in
  let w14 = wr(w13, 14, 109) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 13) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 107) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 110) in
  let w22 = wr(w21, 22, 95) in
  let w23 = wr(w22, 23, 109) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 120) in
  let w26 = wr(w25, 26, 95) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 108) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 61) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 49) in
  let w35 = wr(w34, 35, 104) in
  let w36 = wr(w35, 36, 34) in
  let w37 = wr(w36, 37, 10) in
  let res = validate_buf(w37, 38) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 37, ok);

fn test_38(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 0) in
  let w17 = wr(w16, 17, 98) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 10) in
  let res = validate_buf(w19, 20) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 38, ok);

fn test_39(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 7) in
  let w17 = wr(w16, 17, 98) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 10) in
  let res = validate_buf(w19, 20) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 39, ok);

fn test_40(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 127) in
  let w17 = wr(w16, 17, 98) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 10) in
  let res = validate_buf(w19, 20) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 40, ok);

fn test_41(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 61) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 10) in
  let res = validate_buf(w12, 13) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 41, ok);

fn test_42(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 61) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 53) in
  let w14 = wr(w13, 14, 109) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 125) in
  let w18 = wr(w17, 18, 10) in
  let res = validate_buf(w18, 19) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 42, ok);

fn test_43(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 98) in
  let w7 = wr(w6, 7, 111) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 110) in
  let w10 = wr(w9, 10, 100) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 99) in
  let w13 = wr(w12, 13, 105) in
  let w14 = wr(w13, 14, 100) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 48) in
  let w23 = wr(w22, 23, 46) in
  let w24 = wr(w23, 24, 48) in
  let w25 = wr(w24, 25, 46) in
  let w26 = wr(w25, 26, 48) in
  let w27 = wr(w26, 27, 46) in
  let w28 = wr(w27, 28, 48) in
  let w29 = wr(w28, 29, 47) in
  let w30 = wr(w29, 30, 56) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 10) in
  let w33 = wr(w32, 33, 116) in
  let w34 = wr(w33, 34, 111) in
  let w35 = wr(w34, 35, 107) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 95) in
  let w39 = wr(w38, 39, 98) in
  let w40 = wr(w39, 40, 111) in
  let w41 = wr(w40, 41, 117) in
  let w42 = wr(w41, 42, 110) in
  let w43 = wr(w42, 43, 100) in
  let w44 = wr(w43, 44, 95) in
  let w45 = wr(w44, 45, 99) in
  let w46 = wr(w45, 46, 105) in
  let w47 = wr(w46, 47, 100) in
  let w48 = wr(w47, 48, 114) in
  let w49 = wr(w48, 49, 115) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 61) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 34) in
  let w54 = wr(w53, 54, 49) in
  let w55 = wr(w54, 55, 48) in
  let w56 = wr(w55, 56, 46) in
  let w57 = wr(w56, 57, 49) in
  let w58 = wr(w57, 58, 46) in
  let w59 = wr(w58, 59, 48) in
  let w60 = wr(w59, 60, 46) in
  let w61 = wr(w60, 61, 48) in
  let w62 = wr(w61, 62, 47) in
  let w63 = wr(w62, 63, 49) in
  let w64 = wr(w63, 64, 54) in
  let w65 = wr(w64, 65, 34) in
  let w66 = wr(w65, 66, 10) in
  let res = validate_buf(w66, 67) in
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
  let h7 = wr(h6, 7943, 1447510864) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
