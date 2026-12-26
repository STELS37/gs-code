// Standalone pure-GS zero-libc HashiCorp Vault Cloud Foundry auth method .hcl configuration validator
// Subsystem: selfhost-pure-gs/integrations/vault-cf-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn match_item(s:ints, ks:int, kl:int) -> int =
  (kl == 4 && rd(s, ks + 0) == 114 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 101) ? 0 :
  (kl == 21 && rd(s, ks + 0) == 98 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 117 && rd(s, ks + 3) == 110 && rd(s, ks + 4) == 100 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 97 && rd(s, ks + 7) == 112 && rd(s, ks + 8) == 112 && rd(s, ks + 9) == 108 && rd(s, ks + 10) == 105 && rd(s, ks + 11) == 99 && rd(s, ks + 12) == 97 && rd(s, ks + 13) == 116 && rd(s, ks + 14) == 105 && rd(s, ks + 15) == 111 && rd(s, ks + 16) == 110 && rd(s, ks + 17) == 95 && rd(s, ks + 18) == 105 && rd(s, ks + 19) == 100 && rd(s, ks + 20) == 115) ? 1 :
  (kl == 15 && rd(s, ks + 0) == 98 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 117 && rd(s, ks + 3) == 110 && rd(s, ks + 4) == 100 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 115 && rd(s, ks + 7) == 112 && rd(s, ks + 8) == 97 && rd(s, ks + 9) == 99 && rd(s, ks + 10) == 101 && rd(s, ks + 11) == 95 && rd(s, ks + 12) == 105 && rd(s, ks + 13) == 100 && rd(s, ks + 14) == 115) ? 2 :
  (kl == 22 && rd(s, ks + 0) == 98 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 117 && rd(s, ks + 3) == 110 && rd(s, ks + 4) == 100 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 111 && rd(s, ks + 7) == 114 && rd(s, ks + 8) == 103 && rd(s, ks + 9) == 97 && rd(s, ks + 10) == 110 && rd(s, ks + 11) == 105 && rd(s, ks + 12) == 122 && rd(s, ks + 13) == 97 && rd(s, ks + 14) == 116 && rd(s, ks + 15) == 105 && rd(s, ks + 16) == 111 && rd(s, ks + 17) == 110 && rd(s, ks + 18) == 95 && rd(s, ks + 19) == 105 && rd(s, ks + 20) == 100 && rd(s, ks + 21) == 115) ? 3 :
  (kl == 18 && rd(s, ks + 0) == 98 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 117 && rd(s, ks + 3) == 110 && rd(s, ks + 4) == 100 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 105 && rd(s, ks + 7) == 110 && rd(s, ks + 8) == 115 && rd(s, ks + 9) == 116 && rd(s, ks + 10) == 97 && rd(s, ks + 11) == 110 && rd(s, ks + 12) == 99 && rd(s, ks + 13) == 101 && rd(s, ks + 14) == 95 && rd(s, ks + 15) == 105 && rd(s, ks + 16) == 100 && rd(s, ks + 17) == 115) ? 4 :
  (kl == 18 && rd(s, ks + 0) == 98 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 117 && rd(s, ks + 3) == 110 && rd(s, ks + 4) == 100 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 105 && rd(s, ks + 7) == 112 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 97 && rd(s, ks + 10) == 100 && rd(s, ks + 11) == 100 && rd(s, ks + 12) == 114 && rd(s, ks + 13) == 101 && rd(s, ks + 14) == 115 && rd(s, ks + 15) == 115 && rd(s, ks + 16) == 101 && rd(s, ks + 17) == 115) ? 5 :
  (kl == 9 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 107 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 116 && rd(s, ks + 8) == 108) ? 6 :
  (kl == 13 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 107 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 109 && rd(s, ks + 7) == 97 && rd(s, ks + 8) == 120 && rd(s, ks + 9) == 95 && rd(s, ks + 10) == 116 && rd(s, ks + 11) == 116 && rd(s, ks + 12) == 108) ? 7 :
  (kl == 14 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 107 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 112 && rd(s, ks + 7) == 111 && rd(s, ks + 8) == 108 && rd(s, ks + 9) == 105 && rd(s, ks + 10) == 99 && rd(s, ks + 11) == 105 && rd(s, ks + 12) == 101 && rd(s, ks + 13) == 115) ? 8 :
  (kl == 17 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 107 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 98 && rd(s, ks + 7) == 111 && rd(s, ks + 8) == 117 && rd(s, ks + 9) == 110 && rd(s, ks + 10) == 100 && rd(s, ks + 11) == 95 && rd(s, ks + 12) == 99 && rd(s, ks + 13) == 105 && rd(s, ks + 14) == 100 && rd(s, ks + 15) == 114 && rd(s, ks + 16) == 115) ? 9 :
  (kl == 12 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 107 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 95 && rd(s, ks + 6) == 112 && rd(s, ks + 7) == 101 && rd(s, ks + 8) == 114 && rd(s, ks + 9) == 105 && rd(s, ks + 10) == 111 && rd(s, ks + 11) == 100) ? 10 :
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
  let v = validate_buf(s, 0) in
  record_test(v, 0, (rd(v, 1025) == 0) ? 1 : 0);

fn test_1(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 61) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 99) in
  let b9 = wr(b8, 9, 102) in
  let b10 = wr(b9, 10, 45) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 112) in
  let b13 = wr(b12, 13, 112) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 10) in
  let v = validate_buf(b15, 16) in
  record_test(v, 1, (rd(v, 1025) == 0) ? 1 : 0);

fn test_2(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 112) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 108) in
  let b10 = wr(b9, 10, 105) in
  let b11 = wr(b10, 11, 99) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 95) in
  let b18 = wr(b17, 18, 105) in
  let b19 = wr(b18, 19, 100) in
  let b20 = wr(b19, 20, 115) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 61) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 97) in
  let b26 = wr(b25, 26, 112) in
  let b27 = wr(b26, 27, 112) in
  let b28 = wr(b27, 28, 45) in
  let b29 = wr(b28, 29, 49) in
  let b30 = wr(b29, 30, 50) in
  let b31 = wr(b30, 31, 51) in
  let b32 = wr(b31, 32, 52) in
  let b33 = wr(b32, 33, 34) in
  let b34 = wr(b33, 34, 10) in
  let v = validate_buf(b34, 35) in
  record_test(v, 2, (rd(v, 1025) == 0) ? 1 : 0);

fn test_3(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 115) in
  let b7 = wr(b6, 7, 112) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 105) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 115) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 61) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 112) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 99) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 45) in
  let b25 = wr(b24, 25, 53) in
  let b26 = wr(b25, 26, 54) in
  let b27 = wr(b26, 27, 55) in
  let b28 = wr(b27, 28, 56) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 10) in
  let v = validate_buf(b30, 31) in
  record_test(v, 3, (rd(v, 1025) == 0) ? 1 : 0);

fn test_4(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 103) in
  let b9 = wr(b8, 9, 97) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 105) in
  let b12 = wr(b11, 12, 122) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 116) in
  let b15 = wr(b14, 15, 105) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 110) in
  let b18 = wr(b17, 18, 95) in
  let b19 = wr(b18, 19, 105) in
  let b20 = wr(b19, 20, 100) in
  let b21 = wr(b20, 21, 115) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 61) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 103) in
  let b29 = wr(b28, 29, 45) in
  let b30 = wr(b29, 30, 57) in
  let b31 = wr(b30, 31, 48) in
  let b32 = wr(b31, 32, 49) in
  let b33 = wr(b32, 33, 50) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 10) in
  let v = validate_buf(b35, 36) in
  record_test(v, 4, (rd(v, 1025) == 0) ? 1 : 0);

fn test_5(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 99) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 95) in
  let b15 = wr(b14, 15, 105) in
  let b16 = wr(b15, 16, 100) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 61) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 105) in
  let b23 = wr(b22, 23, 110) in
  let b24 = wr(b23, 24, 115) in
  let b25 = wr(b24, 25, 116) in
  let b26 = wr(b25, 26, 45) in
  let b27 = wr(b26, 27, 51) in
  let b28 = wr(b27, 28, 52) in
  let b29 = wr(b28, 29, 53) in
  let b30 = wr(b29, 30, 54) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 10) in
  let v = validate_buf(b32, 33) in
  record_test(v, 5, (rd(v, 1025) == 0) ? 1 : 0);

fn test_6(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 112) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 97) in
  let b10 = wr(b9, 10, 100) in
  let b11 = wr(b10, 11, 100) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 115) in
  let b15 = wr(b14, 15, 115) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 61) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 49) in
  let b23 = wr(b22, 23, 48) in
  let b24 = wr(b23, 24, 46) in
  let b25 = wr(b24, 25, 48) in
  let b26 = wr(b25, 26, 46) in
  let b27 = wr(b26, 27, 48) in
  let b28 = wr(b27, 28, 46) in
  let b29 = wr(b28, 29, 48) in
  let b30 = wr(b29, 30, 47) in
  let b31 = wr(b30, 31, 50) in
  let b32 = wr(b31, 32, 52) in
  let b33 = wr(b32, 33, 34) in
  let b34 = wr(b33, 34, 10) in
  let v = validate_buf(b34, 35) in
  record_test(v, 6, (rd(v, 1025) == 0) ? 1 : 0);

fn test_7(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 108) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 61) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 49) in
  let b14 = wr(b13, 14, 104) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 10) in
  let v = validate_buf(b16, 17) in
  record_test(v, 7, (rd(v, 1025) == 0) ? 1 : 0);

fn test_8(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 120) in
  let b9 = wr(b8, 9, 95) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 61) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 50) in
  let b18 = wr(b17, 18, 52) in
  let b19 = wr(b18, 19, 104) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 10) in
  let v = validate_buf(b21, 22) in
  record_test(v, 8, (rd(v, 1025) == 0) ? 1 : 0);

fn test_9(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 112) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 108) in
  let b9 = wr(b8, 9, 105) in
  let b10 = wr(b9, 10, 99) in
  let b11 = wr(b10, 11, 105) in
  let b12 = wr(b11, 12, 101) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 61) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 100) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 102) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 117) in
  let b23 = wr(b22, 23, 108) in
  let b24 = wr(b23, 24, 116) in
  let b25 = wr(b24, 25, 44) in
  let b26 = wr(b25, 26, 114) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 97) in
  let b29 = wr(b28, 29, 100) in
  let b30 = wr(b29, 30, 101) in
  let b31 = wr(b30, 31, 114) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 10) in
  let v = validate_buf(b33, 34) in
  record_test(v, 9, (rd(v, 1025) == 0) ? 1 : 0);

fn test_10(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 98) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 117) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 100) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 99) in
  let b13 = wr(b12, 13, 105) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 114) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 49) in
  let b22 = wr(b21, 22, 48) in
  let b23 = wr(b22, 23, 46) in
  let b24 = wr(b23, 24, 48) in
  let b25 = wr(b24, 25, 46) in
  let b26 = wr(b25, 26, 48) in
  let b27 = wr(b26, 27, 46) in
  let b28 = wr(b27, 28, 48) in
  let b29 = wr(b28, 29, 47) in
  let b30 = wr(b29, 30, 56) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 10) in
  let v = validate_buf(b32, 33) in
  record_test(v, 10, (rd(v, 1025) == 0) ? 1 : 0);

fn test_11(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 112) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 114) in
  let b9 = wr(b8, 9, 105) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 100) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 61) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 51) in
  let b17 = wr(b16, 17, 48) in
  let b18 = wr(b17, 18, 109) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 10) in
  let v = validate_buf(b20, 21) in
  record_test(v, 11, (rd(v, 1025) == 0) ? 1 : 0);

fn test_12(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 99) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 112) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 105) in
  let b9 = wr(b8, 9, 111) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 61) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 67) in
  let b16 = wr(b15, 16, 70) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 117) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 104) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 10) in
  let v = validate_buf(b23, 24) in
  record_test(v, 12, (rd(v, 1025) == 0) ? 1 : 0);

fn test_13(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 67) in
  let b3 = wr(b2, 3, 70) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 102) in
  let b9 = wr(b8, 9, 105) in
  let b10 = wr(b9, 10, 103) in
  let b11 = wr(b10, 11, 10) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 111) in
  let b14 = wr(b13, 14, 108) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 61) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 111) in
  let b21 = wr(b20, 21, 112) in
  let b22 = wr(b21, 22, 115) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 10) in
  let v = validate_buf(b24, 25) in
  record_test(v, 13, (rd(v, 1025) == 0) ? 1 : 0);

fn test_14(s:ints) -> ints =
  let b0 = wr(s, 0, 47) in
  let b1 = wr(b0, 1, 47) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 67) in
  let b4 = wr(b3, 4, 70) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 102) in
  let b10 = wr(b9, 10, 105) in
  let b11 = wr(b10, 11, 103) in
  let b12 = wr(b11, 12, 10) in
  let b13 = wr(b12, 13, 98) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 117) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 100) in
  let b18 = wr(b17, 18, 95) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 112) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 99) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 95) in
  let b25 = wr(b24, 25, 105) in
  let b26 = wr(b25, 26, 100) in
  let b27 = wr(b26, 27, 115) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 61) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 49) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 10) in
  let v = validate_buf(b35, 36) in
  record_test(v, 14, (rd(v, 1025) == 0) ? 1 : 0);

fn test_15(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 61) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 115) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 13) in
  let b13 = wr(b12, 13, 10) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 117) in
  let b17 = wr(b16, 17, 110) in
  let b18 = wr(b17, 18, 100) in
  let b19 = wr(b18, 19, 95) in
  let b20 = wr(b19, 20, 115) in
  let b21 = wr(b20, 21, 112) in
  let b22 = wr(b21, 22, 97) in
  let b23 = wr(b22, 23, 99) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 95) in
  let b26 = wr(b25, 26, 105) in
  let b27 = wr(b26, 27, 100) in
  let b28 = wr(b27, 28, 115) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 61) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 115) in
  let b34 = wr(b33, 34, 49) in
  let b35 = wr(b34, 35, 34) in
  let b36 = wr(b35, 36, 13) in
  let b37 = wr(b36, 37, 10) in
  let v = validate_buf(b37, 38) in
  record_test(v, 15, (rd(v, 1025) == 0) ? 1 : 0);

fn test_16(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 109) in
  let b10 = wr(b9, 10, 109) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 10) in
  let b15 = wr(b14, 15, 47) in
  let b16 = wr(b15, 16, 47) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 115) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 99) in
  let b21 = wr(b20, 21, 111) in
  let b22 = wr(b21, 22, 110) in
  let b23 = wr(b22, 23, 100) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 99) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 109) in
  let b28 = wr(b27, 28, 109) in
  let b29 = wr(b28, 29, 101) in
  let b30 = wr(b29, 30, 110) in
  let b31 = wr(b30, 31, 116) in
  let b32 = wr(b31, 32, 10) in
  let v = validate_buf(b32, 33) in
  record_test(v, 16, (rd(v, 1025) == 0) ? 1 : 0);

fn test_17(s:ints) -> ints =
  let b0 = wr(s, 0, 10) in
  let b1 = wr(b0, 1, 10) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 32) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 9) in
  let b6 = wr(b5, 6, 10) in
  let v = validate_buf(b6, 7) in
  record_test(v, 17, (rd(v, 1025) == 0) ? 1 : 0);

fn test_18(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 108) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 61) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 49) in
  let b13 = wr(b12, 13, 56) in
  let b14 = wr(b13, 14, 48) in
  let b15 = wr(b14, 15, 48) in
  let b16 = wr(b15, 16, 10) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 107) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 110) in
  let b22 = wr(b21, 22, 95) in
  let b23 = wr(b22, 23, 109) in
  let b24 = wr(b23, 24, 97) in
  let b25 = wr(b24, 25, 120) in
  let b26 = wr(b25, 26, 95) in
  let b27 = wr(b26, 27, 116) in
  let b28 = wr(b27, 28, 116) in
  let b29 = wr(b28, 29, 108) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 61) in
  let b32 = wr(b31, 32, 32) in
  let b33 = wr(b32, 33, 55) in
  let b34 = wr(b33, 34, 50) in
  let b35 = wr(b34, 35, 48) in
  let b36 = wr(b35, 36, 48) in
  let b37 = wr(b36, 37, 10) in
  let b38 = wr(b37, 38, 116) in
  let b39 = wr(b38, 39, 111) in
  let b40 = wr(b39, 40, 107) in
  let b41 = wr(b40, 41, 101) in
  let b42 = wr(b41, 42, 110) in
  let b43 = wr(b42, 43, 95) in
  let b44 = wr(b43, 44, 112) in
  let b45 = wr(b44, 45, 101) in
  let b46 = wr(b45, 46, 114) in
  let b47 = wr(b46, 47, 105) in
  let b48 = wr(b47, 48, 111) in
  let b49 = wr(b48, 49, 100) in
  let b50 = wr(b49, 50, 32) in
  let b51 = wr(b50, 51, 61) in
  let b52 = wr(b51, 52, 32) in
  let b53 = wr(b52, 53, 54) in
  let b54 = wr(b53, 54, 48) in
  let b55 = wr(b54, 55, 48) in
  let b56 = wr(b55, 56, 10) in
  let v = validate_buf(b56, 57) in
  record_test(v, 18, (rd(v, 1025) == 0) ? 1 : 0);

fn test_19(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 61) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 100) in
  let b12 = wr(b11, 12, 45) in
  let b13 = wr(b12, 13, 99) in
  let b14 = wr(b13, 14, 102) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 10) in
  let b17 = wr(b16, 17, 98) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 117) in
  let b20 = wr(b19, 20, 110) in
  let b21 = wr(b20, 21, 100) in
  let b22 = wr(b21, 22, 95) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 112) in
  let b25 = wr(b24, 25, 112) in
  let b26 = wr(b25, 26, 108) in
  let b27 = wr(b26, 27, 105) in
  let b28 = wr(b27, 28, 99) in
  let b29 = wr(b28, 29, 97) in
  let b30 = wr(b29, 30, 116) in
  let b31 = wr(b30, 31, 105) in
  let b32 = wr(b31, 32, 111) in
  let b33 = wr(b32, 33, 110) in
  let b34 = wr(b33, 34, 95) in
  let b35 = wr(b34, 35, 105) in
  let b36 = wr(b35, 36, 100) in
  let b37 = wr(b36, 37, 115) in
  let b38 = wr(b37, 38, 32) in
  let b39 = wr(b38, 39, 61) in
  let b40 = wr(b39, 40, 32) in
  let b41 = wr(b40, 41, 34) in
  let b42 = wr(b41, 42, 97) in
  let b43 = wr(b42, 43, 112) in
  let b44 = wr(b43, 44, 112) in
  let b45 = wr(b44, 45, 45) in
  let b46 = wr(b45, 46, 49) in
  let b47 = wr(b46, 47, 34) in
  let b48 = wr(b47, 48, 10) in
  let b49 = wr(b48, 49, 98) in
  let b50 = wr(b49, 50, 111) in
  let b51 = wr(b50, 51, 117) in
  let b52 = wr(b51, 52, 110) in
  let b53 = wr(b52, 53, 100) in
  let b54 = wr(b53, 54, 95) in
  let b55 = wr(b54, 55, 115) in
  let b56 = wr(b55, 56, 112) in
  let b57 = wr(b56, 57, 97) in
  let b58 = wr(b57, 58, 99) in
  let b59 = wr(b58, 59, 101) in
  let b60 = wr(b59, 60, 95) in
  let b61 = wr(b60, 61, 105) in
  let b62 = wr(b61, 62, 100) in
  let b63 = wr(b62, 63, 115) in
  let b64 = wr(b63, 64, 32) in
  let b65 = wr(b64, 65, 61) in
  let b66 = wr(b65, 66, 32) in
  let b67 = wr(b66, 67, 34) in
  let b68 = wr(b67, 68, 115) in
  let b69 = wr(b68, 69, 112) in
  let b70 = wr(b69, 70, 97) in
  let b71 = wr(b70, 71, 99) in
  let b72 = wr(b71, 72, 101) in
  let b73 = wr(b72, 73, 45) in
  let b74 = wr(b73, 74, 49) in
  let b75 = wr(b74, 75, 34) in
  let b76 = wr(b75, 76, 10) in
  let b77 = wr(b76, 77, 98) in
  let b78 = wr(b77, 78, 111) in
  let b79 = wr(b78, 79, 117) in
  let b80 = wr(b79, 80, 110) in
  let b81 = wr(b80, 81, 100) in
  let b82 = wr(b81, 82, 95) in
  let b83 = wr(b82, 83, 111) in
  let b84 = wr(b83, 84, 114) in
  let b85 = wr(b84, 85, 103) in
  let b86 = wr(b85, 86, 97) in
  let b87 = wr(b86, 87, 110) in
  let b88 = wr(b87, 88, 105) in
  let b89 = wr(b88, 89, 122) in
  let b90 = wr(b89, 90, 97) in
  let b91 = wr(b90, 91, 116) in
  let b92 = wr(b91, 92, 105) in
  let b93 = wr(b92, 93, 111) in
  let b94 = wr(b93, 94, 110) in
  let b95 = wr(b94, 95, 95) in
  let b96 = wr(b95, 96, 105) in
  let b97 = wr(b96, 97, 100) in
  let b98 = wr(b97, 98, 115) in
  let b99 = wr(b98, 99, 32) in
  let b100 = wr(b99, 100, 61) in
  let b101 = wr(b100, 101, 32) in
  let b102 = wr(b101, 102, 34) in
  let b103 = wr(b102, 103, 111) in
  let b104 = wr(b103, 104, 114) in
  let b105 = wr(b104, 105, 103) in
  let b106 = wr(b105, 106, 45) in
  let b107 = wr(b106, 107, 49) in
  let b108 = wr(b107, 108, 34) in
  let b109 = wr(b108, 109, 10) in
  let b110 = wr(b109, 110, 98) in
  let b111 = wr(b110, 111, 111) in
  let b112 = wr(b111, 112, 117) in
  let b113 = wr(b112, 113, 110) in
  let b114 = wr(b113, 114, 100) in
  let b115 = wr(b114, 115, 95) in
  let b116 = wr(b115, 116, 105) in
  let b117 = wr(b116, 117, 110) in
  let b118 = wr(b117, 118, 115) in
  let b119 = wr(b118, 119, 116) in
  let b120 = wr(b119, 120, 97) in
  let b121 = wr(b120, 121, 110) in
  let b122 = wr(b121, 122, 99) in
  let b123 = wr(b122, 123, 101) in
  let b124 = wr(b123, 124, 95) in
  let b125 = wr(b124, 125, 105) in
  let b126 = wr(b125, 126, 100) in
  let b127 = wr(b126, 127, 115) in
  let b128 = wr(b127, 128, 32) in
  let b129 = wr(b128, 129, 61) in
  let b130 = wr(b129, 130, 32) in
  let b131 = wr(b130, 131, 34) in
  let b132 = wr(b131, 132, 105) in
  let b133 = wr(b132, 133, 110) in
  let b134 = wr(b133, 134, 115) in
  let b135 = wr(b134, 135, 116) in
  let b136 = wr(b135, 136, 45) in
  let b137 = wr(b136, 137, 49) in
  let b138 = wr(b137, 138, 34) in
  let b139 = wr(b138, 139, 10) in
  let b140 = wr(b139, 140, 98) in
  let b141 = wr(b140, 141, 111) in
  let b142 = wr(b141, 142, 117) in
  let b143 = wr(b142, 143, 110) in
  let b144 = wr(b143, 144, 100) in
  let b145 = wr(b144, 145, 95) in
  let b146 = wr(b145, 146, 105) in
  let b147 = wr(b146, 147, 112) in
  let b148 = wr(b147, 148, 95) in
  let b149 = wr(b148, 149, 97) in
  let b150 = wr(b149, 150, 100) in
  let b151 = wr(b150, 151, 100) in
  let b152 = wr(b151, 152, 114) in
  let b153 = wr(b152, 153, 101) in
  let b154 = wr(b153, 154, 115) in
  let b155 = wr(b154, 155, 115) in
  let b156 = wr(b155, 156, 101) in
  let b157 = wr(b156, 157, 115) in
  let b158 = wr(b157, 158, 32) in
  let b159 = wr(b158, 159, 61) in
  let b160 = wr(b159, 160, 32) in
  let b161 = wr(b160, 161, 34) in
  let b162 = wr(b161, 162, 49) in
  let b163 = wr(b162, 163, 48) in
  let b164 = wr(b163, 164, 46) in
  let b165 = wr(b164, 165, 49) in
  let b166 = wr(b165, 166, 46) in
  let b167 = wr(b166, 167, 48) in
  let b168 = wr(b167, 168, 46) in
  let b169 = wr(b168, 169, 48) in
  let b170 = wr(b169, 170, 47) in
  let b171 = wr(b170, 171, 49) in
  let b172 = wr(b171, 172, 54) in
  let b173 = wr(b172, 173, 34) in
  let b174 = wr(b173, 174, 10) in
  let b175 = wr(b174, 175, 116) in
  let b176 = wr(b175, 176, 111) in
  let b177 = wr(b176, 177, 107) in
  let b178 = wr(b177, 178, 101) in
  let b179 = wr(b178, 179, 110) in
  let b180 = wr(b179, 180, 95) in
  let b181 = wr(b180, 181, 116) in
  let b182 = wr(b181, 182, 116) in
  let b183 = wr(b182, 183, 108) in
  let b184 = wr(b183, 184, 32) in
  let b185 = wr(b184, 185, 61) in
  let b186 = wr(b185, 186, 32) in
  let b187 = wr(b186, 187, 51) in
  let b188 = wr(b187, 188, 54) in
  let b189 = wr(b188, 189, 48) in
  let b190 = wr(b189, 190, 48) in
  let b191 = wr(b190, 191, 10) in
  let b192 = wr(b191, 192, 116) in
  let b193 = wr(b192, 193, 111) in
  let b194 = wr(b193, 194, 107) in
  let b195 = wr(b194, 195, 101) in
  let b196 = wr(b195, 196, 110) in
  let b197 = wr(b196, 197, 95) in
  let b198 = wr(b197, 198, 109) in
  let b199 = wr(b198, 199, 97) in
  let b200 = wr(b199, 200, 120) in
  let b201 = wr(b200, 201, 95) in
  let b202 = wr(b201, 202, 116) in
  let b203 = wr(b202, 203, 116) in
  let b204 = wr(b203, 204, 108) in
  let b205 = wr(b204, 205, 32) in
  let b206 = wr(b205, 206, 61) in
  let b207 = wr(b206, 207, 32) in
  let b208 = wr(b207, 208, 56) in
  let b209 = wr(b208, 209, 54) in
  let b210 = wr(b209, 210, 52) in
  let b211 = wr(b210, 211, 48) in
  let b212 = wr(b211, 212, 48) in
  let b213 = wr(b212, 213, 10) in
  let b214 = wr(b213, 214, 116) in
  let b215 = wr(b214, 215, 111) in
  let b216 = wr(b215, 216, 107) in
  let b217 = wr(b216, 217, 101) in
  let b218 = wr(b217, 218, 110) in
  let b219 = wr(b218, 219, 95) in
  let b220 = wr(b219, 220, 112) in
  let b221 = wr(b220, 221, 111) in
  let b222 = wr(b221, 222, 108) in
  let b223 = wr(b222, 223, 105) in
  let b224 = wr(b223, 224, 99) in
  let b225 = wr(b224, 225, 105) in
  let b226 = wr(b225, 226, 101) in
  let b227 = wr(b226, 227, 115) in
  let b228 = wr(b227, 228, 32) in
  let b229 = wr(b228, 229, 61) in
  let b230 = wr(b229, 230, 32) in
  let b231 = wr(b230, 231, 34) in
  let b232 = wr(b231, 232, 100) in
  let b233 = wr(b232, 233, 101) in
  let b234 = wr(b233, 234, 102) in
  let b235 = wr(b234, 235, 97) in
  let b236 = wr(b235, 236, 117) in
  let b237 = wr(b236, 237, 108) in
  let b238 = wr(b237, 238, 116) in
  let b239 = wr(b238, 239, 34) in
  let b240 = wr(b239, 240, 10) in
  let b241 = wr(b240, 241, 116) in
  let b242 = wr(b241, 242, 111) in
  let b243 = wr(b242, 243, 107) in
  let b244 = wr(b243, 244, 101) in
  let b245 = wr(b244, 245, 110) in
  let b246 = wr(b245, 246, 95) in
  let b247 = wr(b246, 247, 98) in
  let b248 = wr(b247, 248, 111) in
  let b249 = wr(b248, 249, 117) in
  let b250 = wr(b249, 250, 110) in
  let b251 = wr(b250, 251, 100) in
  let b252 = wr(b251, 252, 95) in
  let b253 = wr(b252, 253, 99) in
  let b254 = wr(b253, 254, 105) in
  let b255 = wr(b254, 255, 100) in
  let b256 = wr(b255, 256, 114) in
  let b257 = wr(b256, 257, 115) in
  let b258 = wr(b257, 258, 32) in
  let b259 = wr(b258, 259, 61) in
  let b260 = wr(b259, 260, 32) in
  let b261 = wr(b260, 261, 34) in
  let b262 = wr(b261, 262, 49) in
  let b263 = wr(b262, 263, 48) in
  let b264 = wr(b263, 264, 46) in
  let b265 = wr(b264, 265, 48) in
  let b266 = wr(b265, 266, 46) in
  let b267 = wr(b266, 267, 48) in
  let b268 = wr(b267, 268, 46) in
  let b269 = wr(b268, 269, 48) in
  let b270 = wr(b269, 270, 47) in
  let b271 = wr(b270, 271, 56) in
  let b272 = wr(b271, 272, 34) in
  let b273 = wr(b272, 273, 10) in
  let b274 = wr(b273, 274, 116) in
  let b275 = wr(b274, 275, 111) in
  let b276 = wr(b275, 276, 107) in
  let b277 = wr(b276, 277, 101) in
  let b278 = wr(b277, 278, 110) in
  let b279 = wr(b278, 279, 95) in
  let b280 = wr(b279, 280, 112) in
  let b281 = wr(b280, 281, 101) in
  let b282 = wr(b281, 282, 114) in
  let b283 = wr(b282, 283, 105) in
  let b284 = wr(b283, 284, 111) in
  let b285 = wr(b284, 285, 100) in
  let b286 = wr(b285, 286, 32) in
  let b287 = wr(b286, 287, 61) in
  let b288 = wr(b287, 288, 32) in
  let b289 = wr(b288, 289, 49) in
  let b290 = wr(b289, 290, 56) in
  let b291 = wr(b290, 291, 48) in
  let b292 = wr(b291, 292, 48) in
  let b293 = wr(b292, 293, 10) in
  let b294 = wr(b293, 294, 100) in
  let b295 = wr(b294, 295, 101) in
  let b296 = wr(b295, 296, 115) in
  let b297 = wr(b296, 297, 99) in
  let b298 = wr(b297, 298, 114) in
  let b299 = wr(b298, 299, 105) in
  let b300 = wr(b299, 300, 112) in
  let b301 = wr(b300, 301, 116) in
  let b302 = wr(b301, 302, 105) in
  let b303 = wr(b302, 303, 111) in
  let b304 = wr(b303, 304, 110) in
  let b305 = wr(b304, 305, 32) in
  let b306 = wr(b305, 306, 61) in
  let b307 = wr(b306, 307, 32) in
  let b308 = wr(b307, 308, 34) in
  let b309 = wr(b308, 309, 112) in
  let b310 = wr(b309, 310, 114) in
  let b311 = wr(b310, 311, 111) in
  let b312 = wr(b311, 312, 100) in
  let b313 = wr(b312, 313, 34) in
  let b314 = wr(b313, 314, 10) in
  let v = validate_buf(b314, 315) in
  record_test(v, 19, (rd(v, 1025) == 0) ? 1 : 0);

fn test_20(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 61) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 10) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 61) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 98) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 10) in
  let v = validate_buf(b21, 22) in
  record_test(v, 20, (rd(v, 1025) != 0) ? 1 : 0);

fn test_21(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 112) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 108) in
  let b10 = wr(b9, 10, 105) in
  let b11 = wr(b10, 11, 99) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 95) in
  let b18 = wr(b17, 18, 105) in
  let b19 = wr(b18, 19, 100) in
  let b20 = wr(b19, 20, 115) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 61) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 97) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 10) in
  let b28 = wr(b27, 28, 98) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 117) in
  let b31 = wr(b30, 31, 110) in
  let b32 = wr(b31, 32, 100) in
  let b33 = wr(b32, 33, 95) in
  let b34 = wr(b33, 34, 97) in
  let b35 = wr(b34, 35, 112) in
  let b36 = wr(b35, 36, 112) in
  let b37 = wr(b36, 37, 108) in
  let b38 = wr(b37, 38, 105) in
  let b39 = wr(b38, 39, 99) in
  let b40 = wr(b39, 40, 97) in
  let b41 = wr(b40, 41, 116) in
  let b42 = wr(b41, 42, 105) in
  let b43 = wr(b42, 43, 111) in
  let b44 = wr(b43, 44, 110) in
  let b45 = wr(b44, 45, 95) in
  let b46 = wr(b45, 46, 105) in
  let b47 = wr(b46, 47, 100) in
  let b48 = wr(b47, 48, 115) in
  let b49 = wr(b48, 49, 32) in
  let b50 = wr(b49, 50, 61) in
  let b51 = wr(b50, 51, 32) in
  let b52 = wr(b51, 52, 34) in
  let b53 = wr(b52, 53, 98) in
  let b54 = wr(b53, 54, 34) in
  let b55 = wr(b54, 55, 10) in
  let v = validate_buf(b55, 56) in
  record_test(v, 21, (rd(v, 1025) != 0) ? 1 : 0);

fn test_22(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 115) in
  let b7 = wr(b6, 7, 112) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 105) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 115) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 61) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 97) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 10) in
  let b22 = wr(b21, 22, 98) in
  let b23 = wr(b22, 23, 111) in
  let b24 = wr(b23, 24, 117) in
  let b25 = wr(b24, 25, 110) in
  let b26 = wr(b25, 26, 100) in
  let b27 = wr(b26, 27, 95) in
  let b28 = wr(b27, 28, 115) in
  let b29 = wr(b28, 29, 112) in
  let b30 = wr(b29, 30, 97) in
  let b31 = wr(b30, 31, 99) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 95) in
  let b34 = wr(b33, 34, 105) in
  let b35 = wr(b34, 35, 100) in
  let b36 = wr(b35, 36, 115) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 61) in
  let b39 = wr(b38, 39, 32) in
  let b40 = wr(b39, 40, 34) in
  let b41 = wr(b40, 41, 98) in
  let b42 = wr(b41, 42, 34) in
  let b43 = wr(b42, 43, 10) in
  let v = validate_buf(b43, 44) in
  record_test(v, 22, (rd(v, 1025) != 0) ? 1 : 0);

fn test_23(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 103) in
  let b9 = wr(b8, 9, 97) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 105) in
  let b12 = wr(b11, 12, 122) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 116) in
  let b15 = wr(b14, 15, 105) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 110) in
  let b18 = wr(b17, 18, 95) in
  let b19 = wr(b18, 19, 105) in
  let b20 = wr(b19, 20, 100) in
  let b21 = wr(b20, 21, 115) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 61) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 97) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 10) in
  let b29 = wr(b28, 29, 98) in
  let b30 = wr(b29, 30, 111) in
  let b31 = wr(b30, 31, 117) in
  let b32 = wr(b31, 32, 110) in
  let b33 = wr(b32, 33, 100) in
  let b34 = wr(b33, 34, 95) in
  let b35 = wr(b34, 35, 111) in
  let b36 = wr(b35, 36, 114) in
  let b37 = wr(b36, 37, 103) in
  let b38 = wr(b37, 38, 97) in
  let b39 = wr(b38, 39, 110) in
  let b40 = wr(b39, 40, 105) in
  let b41 = wr(b40, 41, 122) in
  let b42 = wr(b41, 42, 97) in
  let b43 = wr(b42, 43, 116) in
  let b44 = wr(b43, 44, 105) in
  let b45 = wr(b44, 45, 111) in
  let b46 = wr(b45, 46, 110) in
  let b47 = wr(b46, 47, 95) in
  let b48 = wr(b47, 48, 105) in
  let b49 = wr(b48, 49, 100) in
  let b50 = wr(b49, 50, 115) in
  let b51 = wr(b50, 51, 32) in
  let b52 = wr(b51, 52, 61) in
  let b53 = wr(b52, 53, 32) in
  let b54 = wr(b53, 54, 34) in
  let b55 = wr(b54, 55, 98) in
  let b56 = wr(b55, 56, 34) in
  let b57 = wr(b56, 57, 10) in
  let v = validate_buf(b57, 58) in
  record_test(v, 23, (rd(v, 1025) != 0) ? 1 : 0);

fn test_24(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 99) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 95) in
  let b15 = wr(b14, 15, 105) in
  let b16 = wr(b15, 16, 100) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 61) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 97) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 10) in
  let b25 = wr(b24, 25, 98) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 117) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 100) in
  let b30 = wr(b29, 30, 95) in
  let b31 = wr(b30, 31, 105) in
  let b32 = wr(b31, 32, 110) in
  let b33 = wr(b32, 33, 115) in
  let b34 = wr(b33, 34, 116) in
  let b35 = wr(b34, 35, 97) in
  let b36 = wr(b35, 36, 110) in
  let b37 = wr(b36, 37, 99) in
  let b38 = wr(b37, 38, 101) in
  let b39 = wr(b38, 39, 95) in
  let b40 = wr(b39, 40, 105) in
  let b41 = wr(b40, 41, 100) in
  let b42 = wr(b41, 42, 115) in
  let b43 = wr(b42, 43, 32) in
  let b44 = wr(b43, 44, 61) in
  let b45 = wr(b44, 45, 32) in
  let b46 = wr(b45, 46, 34) in
  let b47 = wr(b46, 47, 98) in
  let b48 = wr(b47, 48, 34) in
  let b49 = wr(b48, 49, 10) in
  let v = validate_buf(b49, 50) in
  record_test(v, 24, (rd(v, 1025) != 0) ? 1 : 0);

fn test_25(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 112) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 97) in
  let b10 = wr(b9, 10, 100) in
  let b11 = wr(b10, 11, 100) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 115) in
  let b15 = wr(b14, 15, 115) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 61) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 97) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 10) in
  let b25 = wr(b24, 25, 98) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 117) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 100) in
  let b30 = wr(b29, 30, 95) in
  let b31 = wr(b30, 31, 105) in
  let b32 = wr(b31, 32, 112) in
  let b33 = wr(b32, 33, 95) in
  let b34 = wr(b33, 34, 97) in
  let b35 = wr(b34, 35, 100) in
  let b36 = wr(b35, 36, 100) in
  let b37 = wr(b36, 37, 114) in
  let b38 = wr(b37, 38, 101) in
  let b39 = wr(b38, 39, 115) in
  let b40 = wr(b39, 40, 115) in
  let b41 = wr(b40, 41, 101) in
  let b42 = wr(b41, 42, 115) in
  let b43 = wr(b42, 43, 32) in
  let b44 = wr(b43, 44, 61) in
  let b45 = wr(b44, 45, 32) in
  let b46 = wr(b45, 46, 34) in
  let b47 = wr(b46, 47, 98) in
  let b48 = wr(b47, 48, 34) in
  let b49 = wr(b48, 49, 10) in
  let v = validate_buf(b49, 50) in
  record_test(v, 25, (rd(v, 1025) != 0) ? 1 : 0);

fn test_26(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 108) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 61) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 49) in
  let b14 = wr(b13, 14, 104) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 10) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 107) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 110) in
  let b22 = wr(b21, 22, 95) in
  let b23 = wr(b22, 23, 116) in
  let b24 = wr(b23, 24, 116) in
  let b25 = wr(b24, 25, 108) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 61) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 50) in
  let b31 = wr(b30, 31, 104) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 10) in
  let v = validate_buf(b33, 34) in
  record_test(v, 26, (rd(v, 1025) != 0) ? 1 : 0);

fn test_27(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 120) in
  let b9 = wr(b8, 9, 95) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 61) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 49) in
  let b18 = wr(b17, 18, 104) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 10) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 111) in
  let b23 = wr(b22, 23, 107) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 110) in
  let b26 = wr(b25, 26, 95) in
  let b27 = wr(b26, 27, 109) in
  let b28 = wr(b27, 28, 97) in
  let b29 = wr(b28, 29, 120) in
  let b30 = wr(b29, 30, 95) in
  let b31 = wr(b30, 31, 116) in
  let b32 = wr(b31, 32, 116) in
  let b33 = wr(b32, 33, 108) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 61) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 34) in
  let b38 = wr(b37, 38, 50) in
  let b39 = wr(b38, 39, 104) in
  let b40 = wr(b39, 40, 34) in
  let b41 = wr(b40, 41, 10) in
  let v = validate_buf(b41, 42) in
  record_test(v, 27, (rd(v, 1025) != 0) ? 1 : 0);

fn test_28(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 112) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 108) in
  let b9 = wr(b8, 9, 105) in
  let b10 = wr(b9, 10, 99) in
  let b11 = wr(b10, 11, 105) in
  let b12 = wr(b11, 12, 101) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 61) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 10) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 111) in
  let b23 = wr(b22, 23, 107) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 110) in
  let b26 = wr(b25, 26, 95) in
  let b27 = wr(b26, 27, 112) in
  let b28 = wr(b27, 28, 111) in
  let b29 = wr(b28, 29, 108) in
  let b30 = wr(b29, 30, 105) in
  let b31 = wr(b30, 31, 99) in
  let b32 = wr(b31, 32, 105) in
  let b33 = wr(b32, 33, 101) in
  let b34 = wr(b33, 34, 115) in
  let b35 = wr(b34, 35, 32) in
  let b36 = wr(b35, 36, 61) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 98) in
  let b40 = wr(b39, 40, 34) in
  let b41 = wr(b40, 41, 10) in
  let v = validate_buf(b41, 42) in
  record_test(v, 28, (rd(v, 1025) != 0) ? 1 : 0);

fn test_29(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 98) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 117) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 100) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 99) in
  let b13 = wr(b12, 13, 105) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 114) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 116) in
  let b25 = wr(b24, 25, 111) in
  let b26 = wr(b25, 26, 107) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 95) in
  let b30 = wr(b29, 30, 98) in
  let b31 = wr(b30, 31, 111) in
  let b32 = wr(b31, 32, 117) in
  let b33 = wr(b32, 33, 110) in
  let b34 = wr(b33, 34, 100) in
  let b35 = wr(b34, 35, 95) in
  let b36 = wr(b35, 36, 99) in
  let b37 = wr(b36, 37, 105) in
  let b38 = wr(b37, 38, 100) in
  let b39 = wr(b38, 39, 114) in
  let b40 = wr(b39, 40, 115) in
  let b41 = wr(b40, 41, 32) in
  let b42 = wr(b41, 42, 61) in
  let b43 = wr(b42, 43, 32) in
  let b44 = wr(b43, 44, 34) in
  let b45 = wr(b44, 45, 98) in
  let b46 = wr(b45, 46, 34) in
  let b47 = wr(b46, 47, 10) in
  let v = validate_buf(b47, 48) in
  record_test(v, 29, (rd(v, 1025) != 0) ? 1 : 0);

fn test_30(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 112) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 114) in
  let b9 = wr(b8, 9, 105) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 100) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 61) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 109) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 10) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 111) in
  let b22 = wr(b21, 22, 107) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 110) in
  let b25 = wr(b24, 25, 95) in
  let b26 = wr(b25, 26, 112) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 114) in
  let b29 = wr(b28, 29, 105) in
  let b30 = wr(b29, 30, 111) in
  let b31 = wr(b30, 31, 100) in
  let b32 = wr(b31, 32, 32) in
  let b33 = wr(b32, 33, 61) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 34) in
  let b36 = wr(b35, 36, 50) in
  let b37 = wr(b36, 37, 109) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 10) in
  let v = validate_buf(b39, 40) in
  record_test(v, 30, (rd(v, 1025) != 0) ? 1 : 0);

fn test_31(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 99) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 112) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 105) in
  let b9 = wr(b8, 9, 111) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 61) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 10) in
  let b18 = wr(b17, 18, 100) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 115) in
  let b21 = wr(b20, 21, 99) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 105) in
  let b24 = wr(b23, 24, 112) in
  let b25 = wr(b24, 25, 116) in
  let b26 = wr(b25, 26, 105) in
  let b27 = wr(b26, 27, 111) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 61) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 98) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 10) in
  let v = validate_buf(b35, 36) in
  record_test(v, 31, (rd(v, 1025) != 0) ? 1 : 0);

fn test_32(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 119) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 95) in
  let b8 = wr(b7, 8, 107) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 121) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 61) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 120) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 10) in
  let v = validate_buf(b17, 18) in
  record_test(v, 32, (rd(v, 1025) != 0) ? 1 : 0);

fn test_33(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 95) in
  let b5 = wr(b4, 5, 110) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 61) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 111) in
  let b14 = wr(b13, 14, 112) in
  let b15 = wr(b14, 15, 115) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 10) in
  let v = validate_buf(b17, 18) in
  record_test(v, 33, (rd(v, 1025) != 0) ? 1 : 0);

fn test_34(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 102) in
  let b2 = wr(b1, 2, 95) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 100) in
  let b9 = wr(b8, 9, 100) in
  let b10 = wr(b9, 10, 114) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 61) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 104) in
  let b16 = wr(b15, 16, 116) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 112) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 58) in
  let b21 = wr(b20, 21, 47) in
  let b22 = wr(b21, 22, 47) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 112) in
  let b25 = wr(b24, 25, 105) in
  let b26 = wr(b25, 26, 46) in
  let b27 = wr(b26, 27, 99) in
  let b28 = wr(b27, 28, 102) in
  let b29 = wr(b28, 29, 46) in
  let b30 = wr(b29, 30, 108) in
  let b31 = wr(b30, 31, 111) in
  let b32 = wr(b31, 32, 99) in
  let b33 = wr(b32, 33, 97) in
  let b34 = wr(b33, 34, 108) in
  let b35 = wr(b34, 35, 34) in
  let b36 = wr(b35, 36, 10) in
  let v = validate_buf(b36, 37) in
  record_test(v, 34, (rd(v, 1025) != 0) ? 1 : 0);

fn test_35(s:ints) -> ints =
  let b0 = wr(s, 0, 105) in
  let b1 = wr(b0, 1, 100) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 121) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 99) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 114) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 102) in
  let b18 = wr(b17, 18, 105) in
  let b19 = wr(b18, 19, 99) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 115) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 61) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 80) in
  let b29 = wr(b28, 29, 69) in
  let b30 = wr(b29, 30, 77) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 10) in
  let v = validate_buf(b32, 33) in
  record_test(v, 35, (rd(v, 1025) != 0) ? 1 : 0);

fn test_36(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 61) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 13) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 61) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 98) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 10) in
  let v = validate_buf(b21, 22) in
  record_test(v, 36, (rd(v, 1025) != 0) ? 1 : 0);

fn test_37(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 61) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 0) in
  let b10 = wr(b9, 10, 98) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 10) in
  let v = validate_buf(b12, 13) in
  record_test(v, 37, (rd(v, 1025) != 0) ? 1 : 0);

fn test_38(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 99) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 112) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 105) in
  let b9 = wr(b8, 9, 111) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 61) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 1) in
  let b17 = wr(b16, 17, 98) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 10) in
  let v = validate_buf(b19, 20) in
  record_test(v, 38, (rd(v, 1025) != 0) ? 1 : 0);

fn test_39(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 115) in
  let b7 = wr(b6, 7, 112) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 105) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 115) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 61) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 97) in
  let b20 = wr(b19, 20, 127) in
  let b21 = wr(b20, 21, 98) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 10) in
  let v = validate_buf(b23, 24) in
  record_test(v, 39, (rd(v, 1025) != 0) ? 1 : 0);

fn test_40(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 61) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 117) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 109) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 110) in
  let b16 = wr(b15, 16, 97) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 100) in
  let b20 = wr(b19, 20, 10) in
  let v = validate_buf(b20, 21) in
  record_test(v, 40, (rd(v, 1025) != 0) ? 1 : 0);

fn test_41(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 105) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 115) in
  let b10 = wr(b9, 10, 105) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 103) in
  let b13 = wr(b12, 13, 95) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 113) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 10) in
  let v = validate_buf(b17, 18) in
  record_test(v, 41, (rd(v, 1025) != 0) ? 1 : 0);

fn test_42(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 61) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 10) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 10) in
  let v = validate_buf(b12, 13) in
  record_test(v, 42, (rd(v, 1025) != 0) ? 1 : 0);

fn test_43(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 61) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 10) in
  let v = validate_buf(b7, 8) in
  record_test(v, 43, (rd(v, 1025) != 0) ? 1 : 0);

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
  let h7 = wr(h6, 7943, 1447249473) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
