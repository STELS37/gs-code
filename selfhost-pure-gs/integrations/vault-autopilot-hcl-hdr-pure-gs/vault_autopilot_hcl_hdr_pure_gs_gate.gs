// Standalone pure-GS zero-libc HashiCorp Vault Autopilot .hcl configuration validator
// Subsystem: selfhost-pure-gs/integrations/vault-autopilot-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn match_item(s:ints, ks:int, kl:int) -> int =
  (kl == 20 && rd(s, ks + 0) == 99 && rd(s, ks + 1) == 108 && rd(s, ks + 2) == 101 && rd(s, ks + 3) == 97 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 117 && rd(s, ks + 6) == 112 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 100 && rd(s, ks + 9) == 101 && rd(s, ks + 10) == 97 && rd(s, ks + 11) == 100 && rd(s, ks + 12) == 95 && rd(s, ks + 13) == 115 && rd(s, ks + 14) == 101 && rd(s, ks + 15) == 114 && rd(s, ks + 16) == 118 && rd(s, ks + 17) == 101 && rd(s, ks + 18) == 114 && rd(s, ks + 19) == 115) ? 0 :
  (kl == 22 && rd(s, ks + 0) == 108 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 116 && rd(s, ks + 4) == 95 && rd(s, ks + 5) == 99 && rd(s, ks + 6) == 111 && rd(s, ks + 7) == 110 && rd(s, ks + 8) == 116 && rd(s, ks + 9) == 97 && rd(s, ks + 10) == 99 && rd(s, ks + 11) == 116 && rd(s, ks + 12) == 95 && rd(s, ks + 13) == 116 && rd(s, ks + 14) == 104 && rd(s, ks + 15) == 114 && rd(s, ks + 16) == 101 && rd(s, ks + 17) == 115 && rd(s, ks + 18) == 104 && rd(s, ks + 19) == 111 && rd(s, ks + 20) == 108 && rd(s, ks + 21) == 100) ? 1 :
  (kl == 34 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 100 && rd(s, ks + 4) == 95 && rd(s, ks + 5) == 115 && rd(s, ks + 6) == 101 && rd(s, ks + 7) == 114 && rd(s, ks + 8) == 118 && rd(s, ks + 9) == 101 && rd(s, ks + 10) == 114 && rd(s, ks + 11) == 95 && rd(s, ks + 12) == 108 && rd(s, ks + 13) == 97 && rd(s, ks + 14) == 115 && rd(s, ks + 15) == 116 && rd(s, ks + 16) == 95 && rd(s, ks + 17) == 99 && rd(s, ks + 18) == 111 && rd(s, ks + 19) == 110 && rd(s, ks + 20) == 116 && rd(s, ks + 21) == 97 && rd(s, ks + 22) == 99 && rd(s, ks + 23) == 116 && rd(s, ks + 24) == 95 && rd(s, ks + 25) == 116 && rd(s, ks + 26) == 104 && rd(s, ks + 27) == 114 && rd(s, ks + 28) == 101 && rd(s, ks + 29) == 115 && rd(s, ks + 30) == 104 && rd(s, ks + 31) == 111 && rd(s, ks + 32) == 108 && rd(s, ks + 33) == 100) ? 2 :
  (kl == 25 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 114 && rd(s, ks + 3) == 118 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 114 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 115 && rd(s, ks + 8) == 116 && rd(s, ks + 9) == 97 && rd(s, ks + 10) == 98 && rd(s, ks + 11) == 105 && rd(s, ks + 12) == 108 && rd(s, ks + 13) == 105 && rd(s, ks + 14) == 122 && rd(s, ks + 15) == 97 && rd(s, ks + 16) == 116 && rd(s, ks + 17) == 105 && rd(s, ks + 18) == 111 && rd(s, ks + 19) == 110 && rd(s, ks + 20) == 95 && rd(s, ks + 21) == 116 && rd(s, ks + 22) == 105 && rd(s, ks + 23) == 109 && rd(s, ks + 24) == 101) ? 3 :
  (kl == 10 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 105 && rd(s, ks + 2) == 110 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 113 && rd(s, ks + 5) == 117 && rd(s, ks + 6) == 111 && rd(s, ks + 7) == 114 && rd(s, ks + 8) == 117 && rd(s, ks + 9) == 109) ? 4 :
  (kl == 17 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 120 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 116 && rd(s, ks + 5) == 114 && rd(s, ks + 6) == 97 && rd(s, ks + 7) == 105 && rd(s, ks + 8) == 108 && rd(s, ks + 9) == 105 && rd(s, ks + 10) == 110 && rd(s, ks + 11) == 103 && rd(s, ks + 12) == 95 && rd(s, ks + 13) == 108 && rd(s, ks + 14) == 111 && rd(s, ks + 15) == 103 && rd(s, ks + 16) == 115) ? 5 :
  (kl == 25 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 105 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 97 && rd(s, ks + 4) == 98 && rd(s, ks + 5) == 108 && rd(s, ks + 6) == 101 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 117 && rd(s, ks + 9) == 112 && rd(s, ks + 10) == 103 && rd(s, ks + 11) == 114 && rd(s, ks + 12) == 97 && rd(s, ks + 13) == 100 && rd(s, ks + 14) == 101 && rd(s, ks + 15) == 95 && rd(s, ks + 16) == 109 && rd(s, ks + 17) == 105 && rd(s, ks + 18) == 103 && rd(s, ks + 19) == 114 && rd(s, ks + 20) == 97 && rd(s, ks + 21) == 116 && rd(s, ks + 22) == 105 && rd(s, ks + 23) == 111 && rd(s, ks + 24) == 110) ? 6 :
  (kl == 23 && rd(s, ks + 0) == 101 && rd(s, ks + 1) == 110 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 98 && rd(s, ks + 4) == 108 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 114 && rd(s, ks + 8) == 101 && rd(s, ks + 9) == 100 && rd(s, ks + 10) == 117 && rd(s, ks + 11) == 110 && rd(s, ks + 12) == 100 && rd(s, ks + 13) == 97 && rd(s, ks + 14) == 110 && rd(s, ks + 15) == 99 && rd(s, ks + 16) == 121 && rd(s, ks + 17) == 95 && rd(s, ks + 18) == 122 && rd(s, ks + 19) == 111 && rd(s, ks + 20) == 110 && rd(s, ks + 21) == 101 && rd(s, ks + 22) == 115) ? 7 :
  (kl == 22 && rd(s, ks + 0) == 101 && rd(s, ks + 1) == 110 && rd(s, ks + 2) == 97 && rd(s, ks + 3) == 98 && rd(s, ks + 4) == 108 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 99 && rd(s, ks + 8) == 117 && rd(s, ks + 9) == 115 && rd(s, ks + 10) == 116 && rd(s, ks + 11) == 111 && rd(s, ks + 12) == 109 && rd(s, ks + 13) == 95 && rd(s, ks + 14) == 117 && rd(s, ks + 15) == 112 && rd(s, ks + 16) == 103 && rd(s, ks + 17) == 114 && rd(s, ks + 18) == 97 && rd(s, ks + 19) == 100 && rd(s, ks + 20) == 101 && rd(s, ks + 21) == 115) ? 8 :
  (kl == 18 && rd(s, ks + 0) == 114 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 99 && rd(s, ks + 3) == 111 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 99 && rd(s, ks + 6) == 105 && rd(s, ks + 7) == 108 && rd(s, ks + 8) == 101 && rd(s, ks + 9) == 95 && rd(s, ks + 10) == 105 && rd(s, ks + 11) == 110 && rd(s, ks + 12) == 116 && rd(s, ks + 13) == 101 && rd(s, ks + 14) == 114 && rd(s, ks + 15) == 118 && rd(s, ks + 16) == 97 && rd(s, ks + 17) == 108) ? 9 :
  (kl == 15 && rd(s, ks + 0) == 117 && rd(s, ks + 1) == 112 && rd(s, ks + 2) == 103 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 97 && rd(s, ks + 5) == 100 && rd(s, ks + 6) == 101 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 118 && rd(s, ks + 9) == 101 && rd(s, ks + 10) == 114 && rd(s, ks + 11) == 115 && rd(s, ks + 12) == 105 && rd(s, ks + 13) == 111 && rd(s, ks + 14) == 110) ? 10 :
  (kl == 11 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 99 && rd(s, ks + 4) == 114 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 112 && rd(s, ks + 7) == 116 && rd(s, ks + 8) == 105 && rd(s, ks + 9) == 111 && rd(s, ks + 10) == 110) ? 11 :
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
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 112) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 100) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 118) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 117) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 10) in
  let r = validate_buf(w29, 30) in
  record_test(r, 0, (rd(r, 1025) == 0) ? 1 : 0);

fn test_1(s:ints) -> ints =
  let w0 = wr(s, 0, 108) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 95) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 110) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 104) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 104) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 100) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 49) in
  let w27 = wr(w26, 27, 48) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 34) in
  let w30 = wr(w29, 30, 10) in
  let r = validate_buf(w30, 31) in
  record_test(r, 1, (rd(r, 1025) == 0) ? 1 : 0);

fn test_2(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 100) in
  let w4 = wr(w3, 4, 95) in
  let w5 = wr(w4, 5, 115) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 118) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 108) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 95) in
  let w17 = wr(w16, 17, 99) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 99) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 95) in
  let w25 = wr(w24, 25, 116) in
  let w26 = wr(w25, 26, 104) in
  let w27 = wr(w26, 27, 114) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 104) in
  let w31 = wr(w30, 31, 111) in
  let w32 = wr(w31, 32, 108) in
  let w33 = wr(w32, 33, 100) in
  let w34 = wr(w33, 34, 32) in
  let w35 = wr(w34, 35, 61) in
  let w36 = wr(w35, 36, 32) in
  let w37 = wr(w36, 37, 34) in
  let w38 = wr(w37, 38, 50) in
  let w39 = wr(w38, 39, 52) in
  let w40 = wr(w39, 40, 104) in
  let w41 = wr(w40, 41, 34) in
  let w42 = wr(w41, 42, 10) in
  let r = validate_buf(w42, 43) in
  record_test(r, 2, (rd(r, 1025) == 0) ? 1 : 0);

fn test_3(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 98) in
  let w11 = wr(w10, 11, 105) in
  let w12 = wr(w11, 12, 108) in
  let w13 = wr(w12, 13, 105) in
  let w14 = wr(w13, 14, 122) in
  let w15 = wr(w14, 15, 97) in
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
  let w30 = wr(w29, 30, 48) in
  let w31 = wr(w30, 31, 115) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let r = validate_buf(w33, 34) in
  record_test(r, 3, (rd(r, 1025) == 0) ? 1 : 0);

fn test_4(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 51) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let r = validate_buf(w16, 17) in
  record_test(r, 4, (rd(r, 1025) == 0) ? 1 : 0);

fn test_5(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 97) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 105) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 103) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 108) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 103) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 48) in
  let w23 = wr(w22, 23, 48) in
  let w24 = wr(w23, 24, 48) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 10) in
  let r = validate_buf(w26, 27) in
  record_test(r, 5, (rd(r, 1025) == 0) ? 1 : 0);

fn test_6(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 98) in
  let w5 = wr(w4, 5, 108) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 112) in
  let w10 = wr(w9, 10, 103) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 100) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 95) in
  let w16 = wr(w15, 16, 109) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 103) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 111) in
  let w24 = wr(w23, 24, 110) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 102) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 115) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 10) in
  let r = validate_buf(w35, 36) in
  record_test(r, 6, (rd(r, 1025) == 0) ? 1 : 0);

fn test_7(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 98) in
  let w4 = wr(w3, 4, 108) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 117) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 100) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 99) in
  let w16 = wr(w15, 16, 121) in
  let w17 = wr(w16, 17, 95) in
  let w18 = wr(w17, 18, 122) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 110) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 61) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 114) in
  let w29 = wr(w28, 29, 117) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 10) in
  let r = validate_buf(w32, 33) in
  record_test(r, 7, (rd(r, 1025) == 0) ? 1 : 0);

fn test_8(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 98) in
  let w4 = wr(w3, 4, 108) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 99) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 109) in
  let w13 = wr(w12, 13, 95) in
  let w14 = wr(w13, 14, 117) in
  let w15 = wr(w14, 15, 112) in
  let w16 = wr(w15, 16, 103) in
  let w17 = wr(w16, 17, 114) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 100) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 102) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 108) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 10) in
  let r = validate_buf(w32, 33) in
  record_test(r, 8, (rd(r, 1025) == 0) ? 1 : 0);

fn test_9(s:ints) -> ints =
  let w0 = wr(s, 0, 114) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 111) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 105) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 105) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 116) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 118) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 61) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 53) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 10) in
  let r = validate_buf(w25, 26) in
  record_test(r, 9, (rd(r, 1025) == 0) ? 1 : 0);

fn test_10(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 112) in
  let w2 = wr(w1, 2, 103) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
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
  let w19 = wr(w18, 19, 49) in
  let w20 = wr(w19, 20, 46) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 56) in
  let w23 = wr(w22, 23, 46) in
  let w24 = wr(w23, 24, 48) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 10) in
  let r = validate_buf(w26, 27) in
  record_test(r, 10, (rd(r, 1025) == 0) ? 1 : 0);

fn test_11(s:ints) -> ints =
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
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 102) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 117) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 111) in
  let w24 = wr(w23, 24, 112) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 108) in
  let w27 = wr(w26, 27, 111) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 112) in
  let w31 = wr(w30, 31, 111) in
  let w32 = wr(w31, 32, 108) in
  let w33 = wr(w32, 33, 105) in
  let w34 = wr(w33, 34, 99) in
  let w35 = wr(w34, 35, 121) in
  let w36 = wr(w35, 36, 34) in
  let w37 = wr(w36, 37, 10) in
  let r = validate_buf(w37, 38) in
  record_test(r, 11, (rd(r, 1025) == 0) ? 1 : 0);

fn test_12(s:ints) -> ints =
  let r = validate_buf(s, 0) in
  record_test(r, 12, (rd(r, 1025) == 0) ? 1 : 0);

fn test_13(s:ints) -> ints =
  let w0 = wr(s, 0, 35) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 117) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 111) in
  let w6 = wr(w5, 6, 112) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 99) in
  let w13 = wr(w12, 13, 111) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 102) in
  let w16 = wr(w15, 16, 105) in
  let w17 = wr(w16, 17, 103) in
  let w18 = wr(w17, 18, 10) in
  let w19 = wr(w18, 19, 47) in
  let w20 = wr(w19, 20, 47) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 99) in
  let w25 = wr(w24, 25, 111) in
  let w26 = wr(w25, 26, 110) in
  let w27 = wr(w26, 27, 100) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 114) in
  let w30 = wr(w29, 30, 121) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 99) in
  let w33 = wr(w32, 33, 111) in
  let w34 = wr(w33, 34, 109) in
  let w35 = wr(w34, 35, 109) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 116) in
  let w39 = wr(w38, 39, 10) in
  let r = validate_buf(w39, 40) in
  record_test(r, 13, (rd(r, 1025) == 0) ? 1 : 0);

fn test_14(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 51) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 13) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 99) in
  let w21 = wr(w20, 21, 111) in
  let w22 = wr(w21, 22, 110) in
  let w23 = wr(w22, 23, 99) in
  let w24 = wr(w23, 24, 105) in
  let w25 = wr(w24, 25, 108) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 95) in
  let w28 = wr(w27, 28, 105) in
  let w29 = wr(w28, 29, 110) in
  let w30 = wr(w29, 30, 116) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 114) in
  let w33 = wr(w32, 33, 118) in
  let w34 = wr(w33, 34, 97) in
  let w35 = wr(w34, 35, 108) in
  let w36 = wr(w35, 36, 32) in
  let w37 = wr(w36, 37, 61) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 34) in
  let w40 = wr(w39, 40, 53) in
  let w41 = wr(w40, 41, 115) in
  let w42 = wr(w41, 42, 34) in
  let w43 = wr(w42, 43, 13) in
  let w44 = wr(w43, 44, 10) in
  let r = validate_buf(w44, 45) in
  record_test(r, 14, (rd(r, 1025) == 0) ? 1 : 0);

fn test_15(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 112) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 100) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 118) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 117) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 10) in
  let w30 = wr(w29, 30, 109) in
  let w31 = wr(w30, 31, 105) in
  let w32 = wr(w31, 32, 110) in
  let w33 = wr(w32, 33, 95) in
  let w34 = wr(w33, 34, 113) in
  let w35 = wr(w34, 35, 117) in
  let w36 = wr(w35, 36, 111) in
  let w37 = wr(w36, 37, 114) in
  let w38 = wr(w37, 38, 117) in
  let w39 = wr(w38, 39, 109) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 61) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 34) in
  let w44 = wr(w43, 44, 51) in
  let w45 = wr(w44, 45, 34) in
  let w46 = wr(w45, 46, 10) in
  let w47 = wr(w46, 47, 109) in
  let w48 = wr(w47, 48, 97) in
  let w49 = wr(w48, 49, 120) in
  let w50 = wr(w49, 50, 95) in
  let w51 = wr(w50, 51, 116) in
  let w52 = wr(w51, 52, 114) in
  let w53 = wr(w52, 53, 97) in
  let w54 = wr(w53, 54, 105) in
  let w55 = wr(w54, 55, 108) in
  let w56 = wr(w55, 56, 105) in
  let w57 = wr(w56, 57, 110) in
  let w58 = wr(w57, 58, 103) in
  let w59 = wr(w58, 59, 95) in
  let w60 = wr(w59, 60, 108) in
  let w61 = wr(w60, 61, 111) in
  let w62 = wr(w61, 62, 103) in
  let w63 = wr(w62, 63, 115) in
  let w64 = wr(w63, 64, 32) in
  let w65 = wr(w64, 65, 61) in
  let w66 = wr(w65, 66, 32) in
  let w67 = wr(w66, 67, 34) in
  let w68 = wr(w67, 68, 49) in
  let w69 = wr(w68, 69, 48) in
  let w70 = wr(w69, 70, 48) in
  let w71 = wr(w70, 71, 48) in
  let w72 = wr(w71, 72, 34) in
  let w73 = wr(w72, 73, 10) in
  let r = validate_buf(w73, 74) in
  record_test(r, 15, (rd(r, 1025) == 0) ? 1 : 0);

fn test_16(s:ints) -> ints =
  let w0 = wr(s, 0, 108) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 95) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 110) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 104) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 104) in
  let w19 = wr(w18, 19, 111) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 100) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 49) in
  let w27 = wr(w26, 27, 48) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 34) in
  let w30 = wr(w29, 30, 10) in
  let w31 = wr(w30, 31, 115) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 114) in
  let w34 = wr(w33, 34, 118) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 114) in
  let w37 = wr(w36, 37, 95) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 116) in
  let w40 = wr(w39, 40, 97) in
  let w41 = wr(w40, 41, 98) in
  let w42 = wr(w41, 42, 105) in
  let w43 = wr(w42, 43, 108) in
  let w44 = wr(w43, 44, 105) in
  let w45 = wr(w44, 45, 122) in
  let w46 = wr(w45, 46, 97) in
  let w47 = wr(w46, 47, 116) in
  let w48 = wr(w47, 48, 105) in
  let w49 = wr(w48, 49, 111) in
  let w50 = wr(w49, 50, 110) in
  let w51 = wr(w50, 51, 95) in
  let w52 = wr(w51, 52, 116) in
  let w53 = wr(w52, 53, 105) in
  let w54 = wr(w53, 54, 109) in
  let w55 = wr(w54, 55, 101) in
  let w56 = wr(w55, 56, 32) in
  let w57 = wr(w56, 57, 61) in
  let w58 = wr(w57, 58, 32) in
  let w59 = wr(w58, 59, 34) in
  let w60 = wr(w59, 60, 49) in
  let w61 = wr(w60, 61, 48) in
  let w62 = wr(w61, 62, 115) in
  let w63 = wr(w62, 63, 34) in
  let w64 = wr(w63, 64, 10) in
  let r = validate_buf(w64, 65) in
  record_test(r, 16, (rd(r, 1025) == 0) ? 1 : 0);

fn test_17(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 98) in
  let w5 = wr(w4, 5, 108) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 112) in
  let w10 = wr(w9, 10, 103) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 100) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 95) in
  let w16 = wr(w15, 16, 109) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 103) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 111) in
  let w24 = wr(w23, 24, 110) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 102) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 115) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 10) in
  let w36 = wr(w35, 36, 101) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 97) in
  let w39 = wr(w38, 39, 98) in
  let w40 = wr(w39, 40, 108) in
  let w41 = wr(w40, 41, 101) in
  let w42 = wr(w41, 42, 95) in
  let w43 = wr(w42, 43, 114) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 100) in
  let w46 = wr(w45, 46, 117) in
  let w47 = wr(w46, 47, 110) in
  let w48 = wr(w47, 48, 100) in
  let w49 = wr(w48, 49, 97) in
  let w50 = wr(w49, 50, 110) in
  let w51 = wr(w50, 51, 99) in
  let w52 = wr(w51, 52, 121) in
  let w53 = wr(w52, 53, 95) in
  let w54 = wr(w53, 54, 122) in
  let w55 = wr(w54, 55, 111) in
  let w56 = wr(w55, 56, 110) in
  let w57 = wr(w56, 57, 101) in
  let w58 = wr(w57, 58, 115) in
  let w59 = wr(w58, 59, 32) in
  let w60 = wr(w59, 60, 61) in
  let w61 = wr(w60, 61, 32) in
  let w62 = wr(w61, 62, 34) in
  let w63 = wr(w62, 63, 116) in
  let w64 = wr(w63, 64, 114) in
  let w65 = wr(w64, 65, 117) in
  let w66 = wr(w65, 66, 101) in
  let w67 = wr(w66, 67, 34) in
  let w68 = wr(w67, 68, 10) in
  let r = validate_buf(w68, 69) in
  record_test(r, 17, (rd(r, 1025) == 0) ? 1 : 0);

fn test_18(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 98) in
  let w4 = wr(w3, 4, 108) in
  let w5 = wr(w4, 5, 101) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 99) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 109) in
  let w13 = wr(w12, 13, 95) in
  let w14 = wr(w13, 14, 117) in
  let w15 = wr(w14, 15, 112) in
  let w16 = wr(w15, 16, 103) in
  let w17 = wr(w16, 17, 114) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 100) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 102) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 108) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 101) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 10) in
  let w33 = wr(w32, 33, 117) in
  let w34 = wr(w33, 34, 112) in
  let w35 = wr(w34, 35, 103) in
  let w36 = wr(w35, 36, 114) in
  let w37 = wr(w36, 37, 97) in
  let w38 = wr(w37, 38, 100) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 95) in
  let w41 = wr(w40, 41, 118) in
  let w42 = wr(w41, 42, 101) in
  let w43 = wr(w42, 43, 114) in
  let w44 = wr(w43, 44, 115) in
  let w45 = wr(w44, 45, 105) in
  let w46 = wr(w45, 46, 111) in
  let w47 = wr(w46, 47, 110) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 61) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 34) in
  let w52 = wr(w51, 52, 49) in
  let w53 = wr(w52, 53, 46) in
  let w54 = wr(w53, 54, 49) in
  let w55 = wr(w54, 55, 56) in
  let w56 = wr(w55, 56, 34) in
  let w57 = wr(w56, 57, 10) in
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
  let w73 = wr(w72, 73, 111) in
  let w74 = wr(w73, 74, 107) in
  let w75 = wr(w74, 75, 34) in
  let w76 = wr(w75, 76, 10) in
  let r = validate_buf(w76, 77) in
  record_test(r, 18, (rd(r, 1025) == 0) ? 1 : 0);

fn test_19(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 51) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 35) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 113) in
  let w20 = wr(w19, 20, 117) in
  let w21 = wr(w20, 21, 111) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 117) in
  let w24 = wr(w23, 24, 109) in
  let w25 = wr(w24, 25, 10) in
  let w26 = wr(w25, 26, 114) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 99) in
  let w29 = wr(w28, 29, 111) in
  let w30 = wr(w29, 30, 110) in
  let w31 = wr(w30, 31, 99) in
  let w32 = wr(w31, 32, 105) in
  let w33 = wr(w32, 33, 108) in
  let w34 = wr(w33, 34, 101) in
  let w35 = wr(w34, 35, 95) in
  let w36 = wr(w35, 36, 105) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 116) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 114) in
  let w41 = wr(w40, 41, 118) in
  let w42 = wr(w41, 42, 97) in
  let w43 = wr(w42, 43, 108) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 61) in
  let w46 = wr(w45, 46, 32) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 53) in
  let w49 = wr(w48, 49, 115) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 47) in
  let w53 = wr(w52, 53, 47) in
  let w54 = wr(w53, 54, 32) in
  let w55 = wr(w54, 55, 105) in
  let w56 = wr(w55, 56, 110) in
  let w57 = wr(w56, 57, 116) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 114) in
  let w60 = wr(w59, 60, 118) in
  let w61 = wr(w60, 61, 97) in
  let w62 = wr(w61, 62, 108) in
  let w63 = wr(w62, 63, 10) in
  let r = validate_buf(w63, 64) in
  record_test(r, 19, (rd(r, 1025) == 0) ? 1 : 0);

fn test_20(s:ints) -> ints =
  let w0 = wr(s, 0, 32) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 9) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 109) in
  let w5 = wr(w4, 5, 105) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 113) in
  let w9 = wr(w8, 9, 117) in
  let w10 = wr(w9, 10, 111) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 117) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 9) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 9) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 53) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 9) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 10) in
  let r = validate_buf(w27, 28) in
  record_test(r, 20, (rd(r, 1025) == 0) ? 1 : 0);

fn test_21(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 51) in
  let w14 = wr(w13, 14, 10) in
  let r = validate_buf(w14, 15) in
  record_test(r, 21, (rd(r, 1025) == 0) ? 1 : 0);

fn test_22(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 97) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 105) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 103) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 108) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 103) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 49) in
  let w21 = wr(w20, 21, 48) in
  let w22 = wr(w21, 22, 48) in
  let w23 = wr(w22, 23, 48) in
  let w24 = wr(w23, 24, 10) in
  let r = validate_buf(w24, 25) in
  record_test(r, 22, (rd(r, 1025) == 0) ? 1 : 0);

fn test_23(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 112) in
  let w2 = wr(w1, 2, 103) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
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
  let w19 = wr(w18, 19, 49) in
  let w20 = wr(w19, 20, 46) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 56) in
  let w23 = wr(w22, 23, 46) in
  let w24 = wr(w23, 24, 48) in
  let w25 = wr(w24, 25, 34) in
  let r = validate_buf(w25, 26) in
  record_test(r, 23, (rd(r, 1025) == 0) ? 1 : 0);

fn test_24(s:ints) -> ints =
  let w0 = wr(s, 0, 32) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 9) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 13) in
  let w8 = wr(w7, 8, 10) in
  let r = validate_buf(w8, 9) in
  record_test(r, 24, (rd(r, 1025) == 0) ? 1 : 0);

fn test_25(s:ints) -> ints =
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
  let r = validate_buf(w17, 18) in
  record_test(r, 25, (rd(r, 1025) != 0) ? 1 : 0);

fn test_26(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 95) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 120) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 120) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 10) in
  let r = validate_buf(w22, 23) in
  record_test(r, 26, (rd(r, 1025) != 0) ? 1 : 0);

fn test_27(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 51) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 105) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 113) in
  let w22 = wr(w21, 22, 117) in
  let w23 = wr(w22, 23, 111) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 117) in
  let w26 = wr(w25, 26, 109) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 61) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 53) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let r = validate_buf(w33, 34) in
  record_test(r, 27, (rd(r, 1025) != 0) ? 1 : 0);

fn test_28(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 120) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 116) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 97) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 105) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 103) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 108) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 103) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 48) in
  let w23 = wr(w22, 23, 48) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 10) in
  let w26 = wr(w25, 26, 109) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 120) in
  let w29 = wr(w28, 29, 95) in
  let w30 = wr(w29, 30, 116) in
  let w31 = wr(w30, 31, 114) in
  let w32 = wr(w31, 32, 97) in
  let w33 = wr(w32, 33, 105) in
  let w34 = wr(w33, 34, 108) in
  let w35 = wr(w34, 35, 105) in
  let w36 = wr(w35, 36, 110) in
  let w37 = wr(w36, 37, 103) in
  let w38 = wr(w37, 38, 95) in
  let w39 = wr(w38, 39, 108) in
  let w40 = wr(w39, 40, 111) in
  let w41 = wr(w40, 41, 103) in
  let w42 = wr(w41, 42, 115) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 61) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 34) in
  let w47 = wr(w46, 47, 50) in
  let w48 = wr(w47, 48, 48) in
  let w49 = wr(w48, 49, 48) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 10) in
  let r = validate_buf(w51, 52) in
  record_test(r, 28, (rd(r, 1025) != 0) ? 1 : 0);

fn test_29(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 101) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 112) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 100) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 118) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 117) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 10) in
  let w30 = wr(w29, 30, 99) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 97) in
  let w34 = wr(w33, 34, 110) in
  let w35 = wr(w34, 35, 117) in
  let w36 = wr(w35, 36, 112) in
  let w37 = wr(w36, 37, 95) in
  let w38 = wr(w37, 38, 100) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 97) in
  let w41 = wr(w40, 41, 100) in
  let w42 = wr(w41, 42, 95) in
  let w43 = wr(w42, 43, 115) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 114) in
  let w46 = wr(w45, 46, 118) in
  let w47 = wr(w46, 47, 101) in
  let w48 = wr(w47, 48, 114) in
  let w49 = wr(w48, 49, 115) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 61) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 34) in
  let w54 = wr(w53, 54, 102) in
  let w55 = wr(w54, 55, 97) in
  let w56 = wr(w55, 56, 108) in
  let w57 = wr(w56, 57, 115) in
  let w58 = wr(w57, 58, 101) in
  let w59 = wr(w58, 59, 34) in
  let w60 = wr(w59, 60, 10) in
  let r = validate_buf(w60, 61) in
  record_test(r, 29, (rd(r, 1025) != 0) ? 1 : 0);

fn test_30(s:ints) -> ints =
  let w0 = wr(s, 0, 114) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 111) in
  let w4 = wr(w3, 4, 110) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 105) in
  let w7 = wr(w6, 7, 108) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 105) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 116) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 118) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 61) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 53) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 10) in
  let w26 = wr(w25, 26, 114) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 99) in
  let w29 = wr(w28, 29, 111) in
  let w30 = wr(w29, 30, 110) in
  let w31 = wr(w30, 31, 99) in
  let w32 = wr(w31, 32, 105) in
  let w33 = wr(w32, 33, 108) in
  let w34 = wr(w33, 34, 101) in
  let w35 = wr(w34, 35, 95) in
  let w36 = wr(w35, 36, 105) in
  let w37 = wr(w36, 37, 110) in
  let w38 = wr(w37, 38, 116) in
  let w39 = wr(w38, 39, 101) in
  let w40 = wr(w39, 40, 114) in
  let w41 = wr(w40, 41, 118) in
  let w42 = wr(w41, 42, 97) in
  let w43 = wr(w42, 43, 108) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 61) in
  let w46 = wr(w45, 46, 32) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 49) in
  let w49 = wr(w48, 49, 48) in
  let w50 = wr(w49, 50, 115) in
  let w51 = wr(w50, 51, 34) in
  let w52 = wr(w51, 52, 10) in
  let r = validate_buf(w52, 53) in
  record_test(r, 30, (rd(r, 1025) != 0) ? 1 : 0);

fn test_31(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 112) in
  let w2 = wr(w1, 2, 103) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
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
  let w19 = wr(w18, 19, 49) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 10) in
  let w22 = wr(w21, 22, 117) in
  let w23 = wr(w22, 23, 112) in
  let w24 = wr(w23, 24, 103) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 100) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 95) in
  let w30 = wr(w29, 30, 118) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 114) in
  let w33 = wr(w32, 33, 115) in
  let w34 = wr(w33, 34, 105) in
  let w35 = wr(w34, 35, 111) in
  let w36 = wr(w35, 36, 110) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 61) in
  let w39 = wr(w38, 39, 32) in
  let w40 = wr(w39, 40, 34) in
  let w41 = wr(w40, 41, 50) in
  let w42 = wr(w41, 42, 34) in
  let w43 = wr(w42, 43, 10) in
  let r = validate_buf(w43, 44) in
  record_test(r, 31, (rd(r, 1025) != 0) ? 1 : 0);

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
  let r = validate_buf(w35, 36) in
  record_test(r, 32, (rd(r, 1025) != 0) ? 1 : 0);

fn test_33(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 98) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 10) in
  let w23 = wr(w22, 23, 125) in
  let w24 = wr(w23, 24, 10) in
  let r = validate_buf(w24, 25) in
  record_test(r, 33, (rd(r, 1025) != 0) ? 1 : 0);

fn test_34(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 120) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 123) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 125) in
  let w18 = wr(w17, 18, 10) in
  let r = validate_buf(w18, 19) in
  record_test(r, 34, (rd(r, 1025) != 0) ? 1 : 0);

fn test_35(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 51) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 13) in
  let w17 = wr(w16, 17, 100) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 99) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 112) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 111) in
  let w27 = wr(w26, 27, 110) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 120) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 10) in
  let r = validate_buf(w34, 35) in
  record_test(r, 35, (rd(r, 1025) != 0) ? 1 : 0);

fn test_36(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 51) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 0) in
  let w17 = wr(w16, 17, 10) in
  let r = validate_buf(w17, 18) in
  record_test(r, 36, (rd(r, 1025) != 0) ? 1 : 0);

fn test_37(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 51) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 7) in
  let w17 = wr(w16, 17, 10) in
  let r = validate_buf(w17, 18) in
  record_test(r, 37, (rd(r, 1025) != 0) ? 1 : 0);

fn test_38(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 51) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 127) in
  let w17 = wr(w16, 17, 10) in
  let r = validate_buf(w17, 18) in
  record_test(r, 38, (rd(r, 1025) != 0) ? 1 : 0);

fn test_39(s:ints) -> ints =
  let w0 = wr(s, 0, 27) in
  let w1 = wr(w0, 1, 109) in
  let w2 = wr(w1, 2, 105) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 95) in
  let w5 = wr(w4, 5, 113) in
  let w6 = wr(w5, 6, 117) in
  let w7 = wr(w6, 7, 111) in
  let w8 = wr(w7, 8, 114) in
  let w9 = wr(w8, 9, 117) in
  let w10 = wr(w9, 10, 109) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 61) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 51) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 10) in
  let r = validate_buf(w17, 18) in
  record_test(r, 39, (rd(r, 1025) != 0) ? 1 : 0);

fn test_40(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 117) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 99) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 100) in
  let w22 = wr(w21, 22, 10) in
  let r = validate_buf(w22, 23) in
  record_test(r, 40, (rd(r, 1025) != 0) ? 1 : 0);

fn test_41(s:ints) -> ints =
  let w0 = wr(s, 0, 125) in
  let w1 = wr(w0, 1, 10) in
  let r = validate_buf(w1, 2) in
  record_test(r, 41, (rd(r, 1025) != 0) ? 1 : 0);

fn test_42(s:ints) -> ints =
  let w0 = wr(s, 0, 47) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 105) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 118) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 108) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 10) in
  let r = validate_buf(w9, 10) in
  record_test(r, 42, (rd(r, 1025) != 0) ? 1 : 0);

fn test_43(s:ints) -> ints =
  let w0 = wr(s, 0, 109) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 110) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 113) in
  let w5 = wr(w4, 5, 117) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 117) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 10) in
  let r = validate_buf(w12, 13) in
  record_test(r, 43, (rd(r, 1025) != 0) ? 1 : 0);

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
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
