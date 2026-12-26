// Standalone pure-GS zero-libc HashiCorp Vault Database secrets engine .hcl configuration validator
// Subsystem: selfhost-pure-gs/integrations/vault-database-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn match_item(s:ints, ks:int, kl:int) -> int =
  (kl == 11 && rd(s, ks + 0) == 112 && rd(s, ks + 1) == 108 && rd(s, ks + 2) == 117 && rd(s, ks + 3) == 103 && rd(s, ks + 4) == 105 && rd(s, ks + 5) == 110 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 110 && rd(s, ks + 8) == 97 && rd(s, ks + 9) == 109 && rd(s, ks + 10) == 101) ? 0 :
  (kl == 14 && rd(s, ks + 0) == 99 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 110 && rd(s, ks + 3) == 110 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 99 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 105 && rd(s, ks + 8) == 111 && rd(s, ks + 9) == 110 && rd(s, ks + 10) == 95 && rd(s, ks + 11) == 117 && rd(s, ks + 12) == 114 && rd(s, ks + 13) == 108) ? 1 :
  (kl == 13 && rd(s, ks + 0) == 97 && rd(s, ks + 1) == 108 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 111 && rd(s, ks + 4) == 119 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 100 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 114 && rd(s, ks + 9) == 111 && rd(s, ks + 10) == 108 && rd(s, ks + 11) == 101 && rd(s, ks + 12) == 115) ? 2 :
  (kl == 17 && rd(s, ks + 0) == 118 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 114 && rd(s, ks + 3) == 105 && rd(s, ks + 4) == 102 && rd(s, ks + 5) == 121 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 99 && rd(s, ks + 8) == 111 && rd(s, ks + 9) == 110 && rd(s, ks + 10) == 110 && rd(s, ks + 11) == 101 && rd(s, ks + 12) == 99 && rd(s, ks + 13) == 116 && rd(s, ks + 14) == 105 && rd(s, ks + 15) == 111 && rd(s, ks + 16) == 110) ? 3 :
  (kl == 8 && rd(s, ks + 0) == 117 && rd(s, ks + 1) == 115 && rd(s, ks + 2) == 101 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 97 && rd(s, ks + 6) == 109 && rd(s, ks + 7) == 101) ? 4 :
  (kl == 8 && rd(s, ks + 0) == 112 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 115 && rd(s, ks + 4) == 119 && rd(s, ks + 5) == 111 && rd(s, ks + 6) == 114 && rd(s, ks + 7) == 100) ? 5 :
  (kl == 20 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 120 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 111 && rd(s, ks + 5) == 112 && rd(s, ks + 6) == 101 && rd(s, ks + 7) == 110 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 99 && rd(s, ks + 10) == 111 && rd(s, ks + 11) == 110 && rd(s, ks + 12) == 110 && rd(s, ks + 13) == 101 && rd(s, ks + 14) == 99 && rd(s, ks + 15) == 116 && rd(s, ks + 16) == 105 && rd(s, ks + 17) == 111 && rd(s, ks + 18) == 110 && rd(s, ks + 19) == 115) ? 6 :
  (kl == 20 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 120 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 105 && rd(s, ks + 5) == 100 && rd(s, ks + 6) == 108 && rd(s, ks + 7) == 101 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 99 && rd(s, ks + 10) == 111 && rd(s, ks + 11) == 110 && rd(s, ks + 12) == 110 && rd(s, ks + 13) == 101 && rd(s, ks + 14) == 99 && rd(s, ks + 15) == 116 && rd(s, ks + 16) == 105 && rd(s, ks + 17) == 111 && rd(s, ks + 18) == 110 && rd(s, ks + 19) == 115) ? 7 :
  (kl == 23 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 120 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 99 && rd(s, ks + 5) == 111 && rd(s, ks + 6) == 110 && rd(s, ks + 7) == 110 && rd(s, ks + 8) == 101 && rd(s, ks + 9) == 99 && rd(s, ks + 10) == 116 && rd(s, ks + 11) == 105 && rd(s, ks + 12) == 111 && rd(s, ks + 13) == 110 && rd(s, ks + 14) == 95 && rd(s, ks + 15) == 108 && rd(s, ks + 16) == 105 && rd(s, ks + 17) == 102 && rd(s, ks + 18) == 101 && rd(s, ks + 19) == 116 && rd(s, ks + 20) == 105 && rd(s, ks + 21) == 109 && rd(s, ks + 22) == 101) ? 8 :
  (kl == 17 && rd(s, ks + 0) == 117 && rd(s, ks + 1) == 115 && rd(s, ks + 2) == 101 && rd(s, ks + 3) == 114 && rd(s, ks + 4) == 110 && rd(s, ks + 5) == 97 && rd(s, ks + 6) == 109 && rd(s, ks + 7) == 101 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 116 && rd(s, ks + 10) == 101 && rd(s, ks + 11) == 109 && rd(s, ks + 12) == 112 && rd(s, ks + 13) == 108 && rd(s, ks + 14) == 97 && rd(s, ks + 15) == 116 && rd(s, ks + 16) == 101) ? 9 :
  (kl == 15 && rd(s, ks + 0) == 112 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 115 && rd(s, ks + 4) == 119 && rd(s, ks + 5) == 111 && rd(s, ks + 6) == 114 && rd(s, ks + 7) == 100 && rd(s, ks + 8) == 95 && rd(s, ks + 9) == 112 && rd(s, ks + 10) == 111 && rd(s, ks + 11) == 108 && rd(s, ks + 12) == 105 && rd(s, ks + 13) == 99 && rd(s, ks + 14) == 121) ? 10 :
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
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 108) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 103) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 110) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 109) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 61) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 116) in
  let b19 = wr(b18, 19, 103) in
  let b20 = wr(b19, 20, 114) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 115) in
  let b23 = wr(b22, 23, 113) in
  let b24 = wr(b23, 24, 108) in
  let b25 = wr(b24, 25, 45) in
  let b26 = wr(b25, 26, 100) in
  let b27 = wr(b26, 27, 97) in
  let b28 = wr(b27, 28, 116) in
  let b29 = wr(b28, 29, 97) in
  let b30 = wr(b29, 30, 98) in
  let b31 = wr(b30, 31, 97) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 101) in
  let b34 = wr(b33, 34, 45) in
  let b35 = wr(b34, 35, 112) in
  let b36 = wr(b35, 36, 108) in
  let b37 = wr(b36, 37, 117) in
  let b38 = wr(b37, 38, 103) in
  let b39 = wr(b38, 39, 105) in
  let b40 = wr(b39, 40, 110) in
  let b41 = wr(b40, 41, 34) in
  let b42 = wr(b41, 42, 10) in
  let v = validate_buf(b42, 43) in
  record_test(v, 1, (rd(v, 1025) == 0) ? 1 : 0);

fn test_2(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 105) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 95) in
  let b11 = wr(b10, 11, 117) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 61) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 112) in
  let b19 = wr(b18, 19, 111) in
  let b20 = wr(b19, 20, 115) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 103) in
  let b23 = wr(b22, 23, 114) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 113) in
  let b27 = wr(b26, 27, 108) in
  let b28 = wr(b27, 28, 58) in
  let b29 = wr(b28, 29, 47) in
  let b30 = wr(b29, 30, 47) in
  let b31 = wr(b30, 31, 118) in
  let b32 = wr(b31, 32, 97) in
  let b33 = wr(b32, 33, 117) in
  let b34 = wr(b33, 34, 108) in
  let b35 = wr(b34, 35, 116) in
  let b36 = wr(b35, 36, 64) in
  let b37 = wr(b36, 37, 100) in
  let b38 = wr(b37, 38, 98) in
  let b39 = wr(b38, 39, 46) in
  let b40 = wr(b39, 40, 108) in
  let b41 = wr(b40, 41, 111) in
  let b42 = wr(b41, 42, 99) in
  let b43 = wr(b42, 43, 97) in
  let b44 = wr(b43, 44, 108) in
  let b45 = wr(b44, 45, 58) in
  let b46 = wr(b45, 46, 53) in
  let b47 = wr(b46, 47, 52) in
  let b48 = wr(b47, 48, 51) in
  let b49 = wr(b48, 49, 50) in
  let b50 = wr(b49, 50, 47) in
  let b51 = wr(b50, 51, 97) in
  let b52 = wr(b51, 52, 112) in
  let b53 = wr(b52, 53, 112) in
  let b54 = wr(b53, 54, 34) in
  let b55 = wr(b54, 55, 10) in
  let v = validate_buf(b55, 56) in
  record_test(v, 2, (rd(v, 1025) == 0) ? 1 : 0);

fn test_3(s:ints) -> ints =
  let b0 = wr(s, 0, 97) in
  let b1 = wr(b0, 1, 108) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 119) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 100) in
  let b7 = wr(b6, 7, 95) in
  let b8 = wr(b7, 8, 114) in
  let b9 = wr(b8, 9, 111) in
  let b10 = wr(b9, 10, 108) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 61) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 114) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 97) in
  let b20 = wr(b19, 20, 100) in
  let b21 = wr(b20, 21, 111) in
  let b22 = wr(b21, 22, 110) in
  let b23 = wr(b22, 23, 108) in
  let b24 = wr(b23, 24, 121) in
  let b25 = wr(b24, 25, 44) in
  let b26 = wr(b25, 26, 114) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 97) in
  let b29 = wr(b28, 29, 100) in
  let b30 = wr(b29, 30, 119) in
  let b31 = wr(b30, 31, 114) in
  let b32 = wr(b31, 32, 105) in
  let b33 = wr(b32, 33, 116) in
  let b34 = wr(b33, 34, 101) in
  let b35 = wr(b34, 35, 34) in
  let b36 = wr(b35, 36, 10) in
  let v = validate_buf(b36, 37) in
  record_test(v, 3, (rd(v, 1025) == 0) ? 1 : 0);

fn test_4(s:ints) -> ints =
  let b0 = wr(s, 0, 118) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 102) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 99) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 114) in
  let b22 = wr(b21, 22, 117) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 10) in
  let v = validate_buf(b24, 25) in
  record_test(v, 4, (rd(v, 1025) == 0) ? 1 : 0);

fn test_5(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 118) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 117) in
  let b15 = wr(b14, 15, 108) in
  let b16 = wr(b15, 16, 116) in
  let b17 = wr(b16, 17, 45) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 100) in
  let b20 = wr(b19, 20, 109) in
  let b21 = wr(b20, 21, 105) in
  let b22 = wr(b21, 22, 110) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 10) in
  let v = validate_buf(b24, 25) in
  record_test(v, 5, (rd(v, 1025) == 0) ? 1 : 0);

fn test_6(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 115) in
  let b4 = wr(b3, 4, 119) in
  let b5 = wr(b4, 5, 111) in
  let b6 = wr(b5, 6, 114) in
  let b7 = wr(b6, 7, 100) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 51) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 114) in
  let b16 = wr(b15, 16, 51) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 10) in
  let v = validate_buf(b19, 20) in
  record_test(v, 6, (rd(v, 1025) == 0) ? 1 : 0);

fn test_7(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 120) in
  let b3 = wr(b2, 3, 95) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 112) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 111) in
  let b18 = wr(b17, 18, 110) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 61) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 52) in
  let b24 = wr(b23, 24, 10) in
  let v = validate_buf(b24, 25) in
  record_test(v, 7, (rd(v, 1025) == 0) ? 1 : 0);

fn test_8(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 120) in
  let b3 = wr(b2, 3, 95) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 100) in
  let b6 = wr(b5, 6, 108) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 111) in
  let b18 = wr(b17, 18, 110) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 61) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 50) in
  let b24 = wr(b23, 24, 10) in
  let v = validate_buf(b24, 25) in
  record_test(v, 8, (rd(v, 1025) == 0) ? 1 : 0);

fn test_9(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 120) in
  let b3 = wr(b2, 3, 95) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 111) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 105) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 110) in
  let b14 = wr(b13, 14, 95) in
  let b15 = wr(b14, 15, 108) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 102) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 116) in
  let b20 = wr(b19, 20, 105) in
  let b21 = wr(b20, 21, 109) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 61) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 51) in
  let b28 = wr(b27, 28, 48) in
  let b29 = wr(b28, 29, 109) in
  let b30 = wr(b29, 30, 34) in
  let b31 = wr(b30, 31, 10) in
  let v = validate_buf(b31, 32) in
  record_test(v, 9, (rd(v, 1025) == 0) ? 1 : 0);

fn test_10(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 109) in
  let b12 = wr(b11, 12, 112) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 118) in
  let b22 = wr(b21, 22, 45) in
  let b23 = wr(b22, 23, 123) in
  let b24 = wr(b23, 24, 123) in
  let b25 = wr(b24, 25, 46) in
  let b26 = wr(b25, 26, 68) in
  let b27 = wr(b26, 27, 105) in
  let b28 = wr(b27, 28, 115) in
  let b29 = wr(b28, 29, 112) in
  let b30 = wr(b29, 30, 108) in
  let b31 = wr(b30, 31, 97) in
  let b32 = wr(b31, 32, 121) in
  let b33 = wr(b32, 33, 78) in
  let b34 = wr(b33, 34, 97) in
  let b35 = wr(b34, 35, 109) in
  let b36 = wr(b35, 36, 101) in
  let b37 = wr(b36, 37, 125) in
  let b38 = wr(b37, 38, 125) in
  let b39 = wr(b38, 39, 34) in
  let b40 = wr(b39, 40, 10) in
  let v = validate_buf(b40, 41) in
  record_test(v, 10, (rd(v, 1025) == 0) ? 1 : 0);

fn test_11(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 115) in
  let b4 = wr(b3, 4, 119) in
  let b5 = wr(b4, 5, 111) in
  let b6 = wr(b5, 6, 114) in
  let b7 = wr(b6, 7, 100) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 108) in
  let b12 = wr(b11, 12, 105) in
  let b13 = wr(b12, 13, 99) in
  let b14 = wr(b13, 14, 121) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 61) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 114) in
  let b22 = wr(b21, 22, 111) in
  let b23 = wr(b22, 23, 110) in
  let b24 = wr(b23, 24, 103) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 10) in
  let v = validate_buf(b26, 27) in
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
  let b15 = wr(b14, 15, 68) in
  let b16 = wr(b15, 16, 97) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 98) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 115) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 110) in
  let b26 = wr(b25, 26, 103) in
  let b27 = wr(b26, 27, 105) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 101) in
  let b30 = wr(b29, 30, 34) in
  let b31 = wr(b30, 31, 10) in
  let v = validate_buf(b31, 32) in
  record_test(v, 12, (rd(v, 1025) == 0) ? 1 : 0);

fn test_13(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 68) in
  let b3 = wr(b2, 3, 66) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 102) in
  let b9 = wr(b8, 9, 105) in
  let b10 = wr(b9, 10, 103) in
  let b11 = wr(b10, 11, 10) in
  let b12 = wr(b11, 12, 112) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 117) in
  let b15 = wr(b14, 15, 103) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 110) in
  let b18 = wr(b17, 18, 95) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 109) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 61) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 109) in
  let b28 = wr(b27, 28, 121) in
  let b29 = wr(b28, 29, 115) in
  let b30 = wr(b29, 30, 113) in
  let b31 = wr(b30, 31, 108) in
  let b32 = wr(b31, 32, 45) in
  let b33 = wr(b32, 33, 100) in
  let b34 = wr(b33, 34, 97) in
  let b35 = wr(b34, 35, 116) in
  let b36 = wr(b35, 36, 97) in
  let b37 = wr(b36, 37, 98) in
  let b38 = wr(b37, 38, 97) in
  let b39 = wr(b38, 39, 115) in
  let b40 = wr(b39, 40, 101) in
  let b41 = wr(b40, 41, 45) in
  let b42 = wr(b41, 42, 112) in
  let b43 = wr(b42, 43, 108) in
  let b44 = wr(b43, 44, 117) in
  let b45 = wr(b44, 45, 103) in
  let b46 = wr(b45, 46, 105) in
  let b47 = wr(b46, 47, 110) in
  let b48 = wr(b47, 48, 34) in
  let b49 = wr(b48, 49, 10) in
  let v = validate_buf(b49, 50) in
  record_test(v, 13, (rd(v, 1025) == 0) ? 1 : 0);

fn test_14(s:ints) -> ints =
  let b0 = wr(s, 0, 47) in
  let b1 = wr(b0, 1, 47) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 68) in
  let b4 = wr(b3, 4, 66) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 102) in
  let b10 = wr(b9, 10, 105) in
  let b11 = wr(b10, 11, 103) in
  let b12 = wr(b11, 12, 10) in
  let b13 = wr(b12, 13, 117) in
  let b14 = wr(b13, 14, 115) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 114) in
  let b17 = wr(b16, 17, 110) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 109) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 61) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 97) in
  let b26 = wr(b25, 26, 100) in
  let b27 = wr(b26, 27, 109) in
  let b28 = wr(b27, 28, 105) in
  let b29 = wr(b28, 29, 110) in
  let b30 = wr(b29, 30, 34) in
  let b31 = wr(b30, 31, 10) in
  let v = validate_buf(b31, 32) in
  record_test(v, 14, (rd(v, 1025) == 0) ? 1 : 0);

fn test_15(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 109) in
  let b15 = wr(b14, 15, 105) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 13) in
  let b19 = wr(b18, 19, 10) in
  let b20 = wr(b19, 20, 118) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 105) in
  let b24 = wr(b23, 24, 102) in
  let b25 = wr(b24, 25, 121) in
  let b26 = wr(b25, 26, 95) in
  let b27 = wr(b26, 27, 99) in
  let b28 = wr(b27, 28, 111) in
  let b29 = wr(b28, 29, 110) in
  let b30 = wr(b29, 30, 110) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 99) in
  let b33 = wr(b32, 33, 116) in
  let b34 = wr(b33, 34, 105) in
  let b35 = wr(b34, 35, 111) in
  let b36 = wr(b35, 36, 110) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 61) in
  let b39 = wr(b38, 39, 32) in
  let b40 = wr(b39, 40, 102) in
  let b41 = wr(b40, 41, 97) in
  let b42 = wr(b41, 42, 108) in
  let b43 = wr(b42, 43, 115) in
  let b44 = wr(b43, 44, 101) in
  let b45 = wr(b44, 45, 13) in
  let b46 = wr(b45, 46, 10) in
  let v = validate_buf(b46, 47) in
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
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 120) in
  let b3 = wr(b2, 3, 95) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 112) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 111) in
  let b18 = wr(b17, 18, 110) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 61) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 56) in
  let b24 = wr(b23, 24, 10) in
  let b25 = wr(b24, 25, 109) in
  let b26 = wr(b25, 26, 97) in
  let b27 = wr(b26, 27, 120) in
  let b28 = wr(b27, 28, 95) in
  let b29 = wr(b28, 29, 105) in
  let b30 = wr(b29, 30, 100) in
  let b31 = wr(b30, 31, 108) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 95) in
  let b34 = wr(b33, 34, 99) in
  let b35 = wr(b34, 35, 111) in
  let b36 = wr(b35, 36, 110) in
  let b37 = wr(b36, 37, 110) in
  let b38 = wr(b37, 38, 101) in
  let b39 = wr(b38, 39, 99) in
  let b40 = wr(b39, 40, 116) in
  let b41 = wr(b40, 41, 105) in
  let b42 = wr(b41, 42, 111) in
  let b43 = wr(b42, 43, 110) in
  let b44 = wr(b43, 44, 115) in
  let b45 = wr(b44, 45, 32) in
  let b46 = wr(b45, 46, 61) in
  let b47 = wr(b46, 47, 32) in
  let b48 = wr(b47, 48, 52) in
  let b49 = wr(b48, 49, 10) in
  let b50 = wr(b49, 50, 118) in
  let b51 = wr(b50, 51, 101) in
  let b52 = wr(b51, 52, 114) in
  let b53 = wr(b52, 53, 105) in
  let b54 = wr(b53, 54, 102) in
  let b55 = wr(b54, 55, 121) in
  let b56 = wr(b55, 56, 95) in
  let b57 = wr(b56, 57, 99) in
  let b58 = wr(b57, 58, 111) in
  let b59 = wr(b58, 59, 110) in
  let b60 = wr(b59, 60, 110) in
  let b61 = wr(b60, 61, 101) in
  let b62 = wr(b61, 62, 99) in
  let b63 = wr(b62, 63, 116) in
  let b64 = wr(b63, 64, 105) in
  let b65 = wr(b64, 65, 111) in
  let b66 = wr(b65, 66, 110) in
  let b67 = wr(b66, 67, 32) in
  let b68 = wr(b67, 68, 61) in
  let b69 = wr(b68, 69, 32) in
  let b70 = wr(b69, 70, 116) in
  let b71 = wr(b70, 71, 114) in
  let b72 = wr(b71, 72, 117) in
  let b73 = wr(b72, 73, 101) in
  let b74 = wr(b73, 74, 10) in
  let v = validate_buf(b74, 75) in
  record_test(v, 18, (rd(v, 1025) == 0) ? 1 : 0);

fn test_19(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 108) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 103) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 110) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 109) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 61) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 116) in
  let b19 = wr(b18, 19, 103) in
  let b20 = wr(b19, 20, 114) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 115) in
  let b23 = wr(b22, 23, 113) in
  let b24 = wr(b23, 24, 108) in
  let b25 = wr(b24, 25, 45) in
  let b26 = wr(b25, 26, 100) in
  let b27 = wr(b26, 27, 97) in
  let b28 = wr(b27, 28, 116) in
  let b29 = wr(b28, 29, 97) in
  let b30 = wr(b29, 30, 98) in
  let b31 = wr(b30, 31, 97) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 101) in
  let b34 = wr(b33, 34, 45) in
  let b35 = wr(b34, 35, 112) in
  let b36 = wr(b35, 36, 108) in
  let b37 = wr(b36, 37, 117) in
  let b38 = wr(b37, 38, 103) in
  let b39 = wr(b38, 39, 105) in
  let b40 = wr(b39, 40, 110) in
  let b41 = wr(b40, 41, 34) in
  let b42 = wr(b41, 42, 10) in
  let b43 = wr(b42, 43, 99) in
  let b44 = wr(b43, 44, 111) in
  let b45 = wr(b44, 45, 110) in
  let b46 = wr(b45, 46, 110) in
  let b47 = wr(b46, 47, 101) in
  let b48 = wr(b47, 48, 99) in
  let b49 = wr(b48, 49, 116) in
  let b50 = wr(b49, 50, 105) in
  let b51 = wr(b50, 51, 111) in
  let b52 = wr(b51, 52, 110) in
  let b53 = wr(b52, 53, 95) in
  let b54 = wr(b53, 54, 117) in
  let b55 = wr(b54, 55, 114) in
  let b56 = wr(b55, 56, 108) in
  let b57 = wr(b56, 57, 32) in
  let b58 = wr(b57, 58, 61) in
  let b59 = wr(b58, 59, 32) in
  let b60 = wr(b59, 60, 34) in
  let b61 = wr(b60, 61, 112) in
  let b62 = wr(b61, 62, 111) in
  let b63 = wr(b62, 63, 115) in
  let b64 = wr(b63, 64, 116) in
  let b65 = wr(b64, 65, 103) in
  let b66 = wr(b65, 66, 114) in
  let b67 = wr(b66, 67, 101) in
  let b68 = wr(b67, 68, 115) in
  let b69 = wr(b68, 69, 113) in
  let b70 = wr(b69, 70, 108) in
  let b71 = wr(b70, 71, 58) in
  let b72 = wr(b71, 72, 47) in
  let b73 = wr(b72, 73, 47) in
  let b74 = wr(b73, 74, 100) in
  let b75 = wr(b74, 75, 98) in
  let b76 = wr(b75, 76, 46) in
  let b77 = wr(b76, 77, 108) in
  let b78 = wr(b77, 78, 111) in
  let b79 = wr(b78, 79, 99) in
  let b80 = wr(b79, 80, 97) in
  let b81 = wr(b80, 81, 108) in
  let b82 = wr(b81, 82, 58) in
  let b83 = wr(b82, 83, 53) in
  let b84 = wr(b83, 84, 52) in
  let b85 = wr(b84, 85, 51) in
  let b86 = wr(b85, 86, 50) in
  let b87 = wr(b86, 87, 47) in
  let b88 = wr(b87, 88, 112) in
  let b89 = wr(b88, 89, 114) in
  let b90 = wr(b89, 90, 111) in
  let b91 = wr(b90, 91, 100) in
  let b92 = wr(b91, 92, 34) in
  let b93 = wr(b92, 93, 10) in
  let b94 = wr(b93, 94, 97) in
  let b95 = wr(b94, 95, 108) in
  let b96 = wr(b95, 96, 108) in
  let b97 = wr(b96, 97, 111) in
  let b98 = wr(b97, 98, 119) in
  let b99 = wr(b98, 99, 101) in
  let b100 = wr(b99, 100, 100) in
  let b101 = wr(b100, 101, 95) in
  let b102 = wr(b101, 102, 114) in
  let b103 = wr(b102, 103, 111) in
  let b104 = wr(b103, 104, 108) in
  let b105 = wr(b104, 105, 101) in
  let b106 = wr(b105, 106, 115) in
  let b107 = wr(b106, 107, 32) in
  let b108 = wr(b107, 108, 61) in
  let b109 = wr(b108, 109, 32) in
  let b110 = wr(b109, 110, 34) in
  let b111 = wr(b110, 111, 97) in
  let b112 = wr(b111, 112, 112) in
  let b113 = wr(b112, 113, 112) in
  let b114 = wr(b113, 114, 34) in
  let b115 = wr(b114, 115, 10) in
  let b116 = wr(b115, 116, 118) in
  let b117 = wr(b116, 117, 101) in
  let b118 = wr(b117, 118, 114) in
  let b119 = wr(b118, 119, 105) in
  let b120 = wr(b119, 120, 102) in
  let b121 = wr(b120, 121, 121) in
  let b122 = wr(b121, 122, 95) in
  let b123 = wr(b122, 123, 99) in
  let b124 = wr(b123, 124, 111) in
  let b125 = wr(b124, 125, 110) in
  let b126 = wr(b125, 126, 110) in
  let b127 = wr(b126, 127, 101) in
  let b128 = wr(b127, 128, 99) in
  let b129 = wr(b128, 129, 116) in
  let b130 = wr(b129, 130, 105) in
  let b131 = wr(b130, 131, 111) in
  let b132 = wr(b131, 132, 110) in
  let b133 = wr(b132, 133, 32) in
  let b134 = wr(b133, 134, 61) in
  let b135 = wr(b134, 135, 32) in
  let b136 = wr(b135, 136, 116) in
  let b137 = wr(b136, 137, 114) in
  let b138 = wr(b137, 138, 117) in
  let b139 = wr(b138, 139, 101) in
  let b140 = wr(b139, 140, 10) in
  let b141 = wr(b140, 141, 117) in
  let b142 = wr(b141, 142, 115) in
  let b143 = wr(b142, 143, 101) in
  let b144 = wr(b143, 144, 114) in
  let b145 = wr(b144, 145, 110) in
  let b146 = wr(b145, 146, 97) in
  let b147 = wr(b146, 147, 109) in
  let b148 = wr(b147, 148, 101) in
  let b149 = wr(b148, 149, 32) in
  let b150 = wr(b149, 150, 61) in
  let b151 = wr(b150, 151, 32) in
  let b152 = wr(b151, 152, 34) in
  let b153 = wr(b152, 153, 118) in
  let b154 = wr(b153, 154, 97) in
  let b155 = wr(b154, 155, 117) in
  let b156 = wr(b155, 156, 108) in
  let b157 = wr(b156, 157, 116) in
  let b158 = wr(b157, 158, 34) in
  let b159 = wr(b158, 159, 10) in
  let b160 = wr(b159, 160, 112) in
  let b161 = wr(b160, 161, 97) in
  let b162 = wr(b161, 162, 115) in
  let b163 = wr(b162, 163, 115) in
  let b164 = wr(b163, 164, 119) in
  let b165 = wr(b164, 165, 111) in
  let b166 = wr(b165, 166, 114) in
  let b167 = wr(b166, 167, 100) in
  let b168 = wr(b167, 168, 32) in
  let b169 = wr(b168, 169, 61) in
  let b170 = wr(b169, 170, 32) in
  let b171 = wr(b170, 171, 34) in
  let b172 = wr(b171, 172, 112) in
  let b173 = wr(b172, 173, 119) in
  let b174 = wr(b173, 174, 34) in
  let b175 = wr(b174, 175, 10) in
  let b176 = wr(b175, 176, 109) in
  let b177 = wr(b176, 177, 97) in
  let b178 = wr(b177, 178, 120) in
  let b179 = wr(b178, 179, 95) in
  let b180 = wr(b179, 180, 111) in
  let b181 = wr(b180, 181, 112) in
  let b182 = wr(b181, 182, 101) in
  let b183 = wr(b182, 183, 110) in
  let b184 = wr(b183, 184, 95) in
  let b185 = wr(b184, 185, 99) in
  let b186 = wr(b185, 186, 111) in
  let b187 = wr(b186, 187, 110) in
  let b188 = wr(b187, 188, 110) in
  let b189 = wr(b188, 189, 101) in
  let b190 = wr(b189, 190, 99) in
  let b191 = wr(b190, 191, 116) in
  let b192 = wr(b191, 192, 105) in
  let b193 = wr(b192, 193, 111) in
  let b194 = wr(b193, 194, 110) in
  let b195 = wr(b194, 195, 115) in
  let b196 = wr(b195, 196, 32) in
  let b197 = wr(b196, 197, 61) in
  let b198 = wr(b197, 198, 32) in
  let b199 = wr(b198, 199, 52) in
  let b200 = wr(b199, 200, 10) in
  let b201 = wr(b200, 201, 109) in
  let b202 = wr(b201, 202, 97) in
  let b203 = wr(b202, 203, 120) in
  let b204 = wr(b203, 204, 95) in
  let b205 = wr(b204, 205, 105) in
  let b206 = wr(b205, 206, 100) in
  let b207 = wr(b206, 207, 108) in
  let b208 = wr(b207, 208, 101) in
  let b209 = wr(b208, 209, 95) in
  let b210 = wr(b209, 210, 99) in
  let b211 = wr(b210, 211, 111) in
  let b212 = wr(b211, 212, 110) in
  let b213 = wr(b212, 213, 110) in
  let b214 = wr(b213, 214, 101) in
  let b215 = wr(b214, 215, 99) in
  let b216 = wr(b215, 216, 116) in
  let b217 = wr(b216, 217, 105) in
  let b218 = wr(b217, 218, 111) in
  let b219 = wr(b218, 219, 110) in
  let b220 = wr(b219, 220, 115) in
  let b221 = wr(b220, 221, 32) in
  let b222 = wr(b221, 222, 61) in
  let b223 = wr(b222, 223, 32) in
  let b224 = wr(b223, 224, 50) in
  let b225 = wr(b224, 225, 10) in
  let b226 = wr(b225, 226, 109) in
  let b227 = wr(b226, 227, 97) in
  let b228 = wr(b227, 228, 120) in
  let b229 = wr(b228, 229, 95) in
  let b230 = wr(b229, 230, 99) in
  let b231 = wr(b230, 231, 111) in
  let b232 = wr(b231, 232, 110) in
  let b233 = wr(b232, 233, 110) in
  let b234 = wr(b233, 234, 101) in
  let b235 = wr(b234, 235, 99) in
  let b236 = wr(b235, 236, 116) in
  let b237 = wr(b236, 237, 105) in
  let b238 = wr(b237, 238, 111) in
  let b239 = wr(b238, 239, 110) in
  let b240 = wr(b239, 240, 95) in
  let b241 = wr(b240, 241, 108) in
  let b242 = wr(b241, 242, 105) in
  let b243 = wr(b242, 243, 102) in
  let b244 = wr(b243, 244, 101) in
  let b245 = wr(b244, 245, 116) in
  let b246 = wr(b245, 246, 105) in
  let b247 = wr(b246, 247, 109) in
  let b248 = wr(b247, 248, 101) in
  let b249 = wr(b248, 249, 32) in
  let b250 = wr(b249, 250, 61) in
  let b251 = wr(b250, 251, 32) in
  let b252 = wr(b251, 252, 34) in
  let b253 = wr(b252, 253, 49) in
  let b254 = wr(b253, 254, 104) in
  let b255 = wr(b254, 255, 34) in
  let b256 = wr(b255, 256, 10) in
  let b257 = wr(b256, 257, 117) in
  let b258 = wr(b257, 258, 115) in
  let b259 = wr(b258, 259, 101) in
  let b260 = wr(b259, 260, 114) in
  let b261 = wr(b260, 261, 110) in
  let b262 = wr(b261, 262, 97) in
  let b263 = wr(b262, 263, 109) in
  let b264 = wr(b263, 264, 101) in
  let b265 = wr(b264, 265, 95) in
  let b266 = wr(b265, 266, 116) in
  let b267 = wr(b266, 267, 101) in
  let b268 = wr(b267, 268, 109) in
  let b269 = wr(b268, 269, 112) in
  let b270 = wr(b269, 270, 108) in
  let b271 = wr(b270, 271, 97) in
  let b272 = wr(b271, 272, 116) in
  let b273 = wr(b272, 273, 101) in
  let b274 = wr(b273, 274, 32) in
  let b275 = wr(b274, 275, 61) in
  let b276 = wr(b275, 276, 32) in
  let b277 = wr(b276, 277, 34) in
  let b278 = wr(b277, 278, 117) in
  let b279 = wr(b278, 279, 34) in
  let b280 = wr(b279, 280, 10) in
  let b281 = wr(b280, 281, 112) in
  let b282 = wr(b281, 282, 97) in
  let b283 = wr(b282, 283, 115) in
  let b284 = wr(b283, 284, 115) in
  let b285 = wr(b284, 285, 119) in
  let b286 = wr(b285, 286, 111) in
  let b287 = wr(b286, 287, 114) in
  let b288 = wr(b287, 288, 100) in
  let b289 = wr(b288, 289, 95) in
  let b290 = wr(b289, 290, 112) in
  let b291 = wr(b290, 291, 111) in
  let b292 = wr(b291, 292, 108) in
  let b293 = wr(b292, 293, 105) in
  let b294 = wr(b293, 294, 99) in
  let b295 = wr(b294, 295, 121) in
  let b296 = wr(b295, 296, 32) in
  let b297 = wr(b296, 297, 61) in
  let b298 = wr(b297, 298, 32) in
  let b299 = wr(b298, 299, 34) in
  let b300 = wr(b299, 300, 100) in
  let b301 = wr(b300, 301, 101) in
  let b302 = wr(b301, 302, 102) in
  let b303 = wr(b302, 303, 97) in
  let b304 = wr(b303, 304, 117) in
  let b305 = wr(b304, 305, 108) in
  let b306 = wr(b305, 306, 116) in
  let b307 = wr(b306, 307, 34) in
  let b308 = wr(b307, 308, 10) in
  let b309 = wr(b308, 309, 100) in
  let b310 = wr(b309, 310, 101) in
  let b311 = wr(b310, 311, 115) in
  let b312 = wr(b311, 312, 99) in
  let b313 = wr(b312, 313, 114) in
  let b314 = wr(b313, 314, 105) in
  let b315 = wr(b314, 315, 112) in
  let b316 = wr(b315, 316, 116) in
  let b317 = wr(b316, 317, 105) in
  let b318 = wr(b317, 318, 111) in
  let b319 = wr(b318, 319, 110) in
  let b320 = wr(b319, 320, 32) in
  let b321 = wr(b320, 321, 61) in
  let b322 = wr(b321, 322, 32) in
  let b323 = wr(b322, 323, 34) in
  let b324 = wr(b323, 324, 112) in
  let b325 = wr(b324, 325, 114) in
  let b326 = wr(b325, 326, 111) in
  let b327 = wr(b326, 327, 100) in
  let b328 = wr(b327, 328, 34) in
  let b329 = wr(b328, 329, 10) in
  let v = validate_buf(b329, 330) in
  record_test(v, 19, (rd(v, 1025) == 0) ? 1 : 0);

fn test_20(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 108) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 103) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 110) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 109) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 61) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 10) in
  let b18 = wr(b17, 18, 112) in
  let b19 = wr(b18, 19, 108) in
  let b20 = wr(b19, 20, 117) in
  let b21 = wr(b20, 21, 103) in
  let b22 = wr(b21, 22, 105) in
  let b23 = wr(b22, 23, 110) in
  let b24 = wr(b23, 24, 95) in
  let b25 = wr(b24, 25, 110) in
  let b26 = wr(b25, 26, 97) in
  let b27 = wr(b26, 27, 109) in
  let b28 = wr(b27, 28, 101) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 61) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 98) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 10) in
  let v = validate_buf(b35, 36) in
  record_test(v, 20, (rd(v, 1025) != 0) ? 1 : 0);

fn test_21(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 105) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 95) in
  let b11 = wr(b10, 11, 117) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 61) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 10) in
  let b21 = wr(b20, 21, 99) in
  let b22 = wr(b21, 22, 111) in
  let b23 = wr(b22, 23, 110) in
  let b24 = wr(b23, 24, 110) in
  let b25 = wr(b24, 25, 101) in
  let b26 = wr(b25, 26, 99) in
  let b27 = wr(b26, 27, 116) in
  let b28 = wr(b27, 28, 105) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 110) in
  let b31 = wr(b30, 31, 95) in
  let b32 = wr(b31, 32, 117) in
  let b33 = wr(b32, 33, 114) in
  let b34 = wr(b33, 34, 108) in
  let b35 = wr(b34, 35, 32) in
  let b36 = wr(b35, 36, 61) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 98) in
  let b40 = wr(b39, 40, 34) in
  let b41 = wr(b40, 41, 10) in
  let v = validate_buf(b41, 42) in
  record_test(v, 21, (rd(v, 1025) != 0) ? 1 : 0);

fn test_22(s:ints) -> ints =
  let b0 = wr(s, 0, 97) in
  let b1 = wr(b0, 1, 108) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 119) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 100) in
  let b7 = wr(b6, 7, 95) in
  let b8 = wr(b7, 8, 114) in
  let b9 = wr(b8, 9, 111) in
  let b10 = wr(b9, 10, 108) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 61) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 97) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 10) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 108) in
  let b22 = wr(b21, 22, 108) in
  let b23 = wr(b22, 23, 111) in
  let b24 = wr(b23, 24, 119) in
  let b25 = wr(b24, 25, 101) in
  let b26 = wr(b25, 26, 100) in
  let b27 = wr(b26, 27, 95) in
  let b28 = wr(b27, 28, 114) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 108) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 32) in
  let b34 = wr(b33, 34, 61) in
  let b35 = wr(b34, 35, 32) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 98) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 10) in
  let v = validate_buf(b39, 40) in
  record_test(v, 22, (rd(v, 1025) != 0) ? 1 : 0);

fn test_23(s:ints) -> ints =
  let b0 = wr(s, 0, 118) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 102) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 99) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 114) in
  let b22 = wr(b21, 22, 117) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 10) in
  let b25 = wr(b24, 25, 118) in
  let b26 = wr(b25, 26, 101) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 105) in
  let b29 = wr(b28, 29, 102) in
  let b30 = wr(b29, 30, 121) in
  let b31 = wr(b30, 31, 95) in
  let b32 = wr(b31, 32, 99) in
  let b33 = wr(b32, 33, 111) in
  let b34 = wr(b33, 34, 110) in
  let b35 = wr(b34, 35, 110) in
  let b36 = wr(b35, 36, 101) in
  let b37 = wr(b36, 37, 99) in
  let b38 = wr(b37, 38, 116) in
  let b39 = wr(b38, 39, 105) in
  let b40 = wr(b39, 40, 111) in
  let b41 = wr(b40, 41, 110) in
  let b42 = wr(b41, 42, 32) in
  let b43 = wr(b42, 43, 61) in
  let b44 = wr(b43, 44, 32) in
  let b45 = wr(b44, 45, 102) in
  let b46 = wr(b45, 46, 97) in
  let b47 = wr(b46, 47, 108) in
  let b48 = wr(b47, 48, 115) in
  let b49 = wr(b48, 49, 101) in
  let b50 = wr(b49, 50, 10) in
  let v = validate_buf(b50, 51) in
  record_test(v, 23, (rd(v, 1025) != 0) ? 1 : 0);

fn test_24(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 10) in
  let b15 = wr(b14, 15, 117) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 101) in
  let b18 = wr(b17, 18, 114) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 109) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 61) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 98) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 10) in
  let v = validate_buf(b29, 30) in
  record_test(v, 24, (rd(v, 1025) != 0) ? 1 : 0);

fn test_25(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 115) in
  let b4 = wr(b3, 4, 119) in
  let b5 = wr(b4, 5, 111) in
  let b6 = wr(b5, 6, 114) in
  let b7 = wr(b6, 7, 100) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 10) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 97) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 115) in
  let b19 = wr(b18, 19, 119) in
  let b20 = wr(b19, 20, 111) in
  let b21 = wr(b20, 21, 114) in
  let b22 = wr(b21, 22, 100) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 61) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 98) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 10) in
  let v = validate_buf(b29, 30) in
  record_test(v, 25, (rd(v, 1025) != 0) ? 1 : 0);

fn test_26(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 120) in
  let b3 = wr(b2, 3, 95) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 112) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 111) in
  let b18 = wr(b17, 18, 110) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 61) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 49) in
  let b24 = wr(b23, 24, 10) in
  let b25 = wr(b24, 25, 109) in
  let b26 = wr(b25, 26, 97) in
  let b27 = wr(b26, 27, 120) in
  let b28 = wr(b27, 28, 95) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 112) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 110) in
  let b33 = wr(b32, 33, 95) in
  let b34 = wr(b33, 34, 99) in
  let b35 = wr(b34, 35, 111) in
  let b36 = wr(b35, 36, 110) in
  let b37 = wr(b36, 37, 110) in
  let b38 = wr(b37, 38, 101) in
  let b39 = wr(b38, 39, 99) in
  let b40 = wr(b39, 40, 116) in
  let b41 = wr(b40, 41, 105) in
  let b42 = wr(b41, 42, 111) in
  let b43 = wr(b42, 43, 110) in
  let b44 = wr(b43, 44, 115) in
  let b45 = wr(b44, 45, 32) in
  let b46 = wr(b45, 46, 61) in
  let b47 = wr(b46, 47, 32) in
  let b48 = wr(b47, 48, 50) in
  let b49 = wr(b48, 49, 10) in
  let v = validate_buf(b49, 50) in
  record_test(v, 26, (rd(v, 1025) != 0) ? 1 : 0);

fn test_27(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 120) in
  let b3 = wr(b2, 3, 95) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 100) in
  let b6 = wr(b5, 6, 108) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 111) in
  let b18 = wr(b17, 18, 110) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 61) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 49) in
  let b24 = wr(b23, 24, 10) in
  let b25 = wr(b24, 25, 109) in
  let b26 = wr(b25, 26, 97) in
  let b27 = wr(b26, 27, 120) in
  let b28 = wr(b27, 28, 95) in
  let b29 = wr(b28, 29, 105) in
  let b30 = wr(b29, 30, 100) in
  let b31 = wr(b30, 31, 108) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 95) in
  let b34 = wr(b33, 34, 99) in
  let b35 = wr(b34, 35, 111) in
  let b36 = wr(b35, 36, 110) in
  let b37 = wr(b36, 37, 110) in
  let b38 = wr(b37, 38, 101) in
  let b39 = wr(b38, 39, 99) in
  let b40 = wr(b39, 40, 116) in
  let b41 = wr(b40, 41, 105) in
  let b42 = wr(b41, 42, 111) in
  let b43 = wr(b42, 43, 110) in
  let b44 = wr(b43, 44, 115) in
  let b45 = wr(b44, 45, 32) in
  let b46 = wr(b45, 46, 61) in
  let b47 = wr(b46, 47, 32) in
  let b48 = wr(b47, 48, 50) in
  let b49 = wr(b48, 49, 10) in
  let v = validate_buf(b49, 50) in
  record_test(v, 27, (rd(v, 1025) != 0) ? 1 : 0);

fn test_28(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 120) in
  let b3 = wr(b2, 3, 95) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 111) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 105) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 110) in
  let b14 = wr(b13, 14, 95) in
  let b15 = wr(b14, 15, 108) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 102) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 116) in
  let b20 = wr(b19, 20, 105) in
  let b21 = wr(b20, 21, 109) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 61) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 49) in
  let b28 = wr(b27, 28, 109) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 10) in
  let b31 = wr(b30, 31, 109) in
  let b32 = wr(b31, 32, 97) in
  let b33 = wr(b32, 33, 120) in
  let b34 = wr(b33, 34, 95) in
  let b35 = wr(b34, 35, 99) in
  let b36 = wr(b35, 36, 111) in
  let b37 = wr(b36, 37, 110) in
  let b38 = wr(b37, 38, 110) in
  let b39 = wr(b38, 39, 101) in
  let b40 = wr(b39, 40, 99) in
  let b41 = wr(b40, 41, 116) in
  let b42 = wr(b41, 42, 105) in
  let b43 = wr(b42, 43, 111) in
  let b44 = wr(b43, 44, 110) in
  let b45 = wr(b44, 45, 95) in
  let b46 = wr(b45, 46, 108) in
  let b47 = wr(b46, 47, 105) in
  let b48 = wr(b47, 48, 102) in
  let b49 = wr(b48, 49, 101) in
  let b50 = wr(b49, 50, 116) in
  let b51 = wr(b50, 51, 105) in
  let b52 = wr(b51, 52, 109) in
  let b53 = wr(b52, 53, 101) in
  let b54 = wr(b53, 54, 32) in
  let b55 = wr(b54, 55, 61) in
  let b56 = wr(b55, 56, 32) in
  let b57 = wr(b56, 57, 34) in
  let b58 = wr(b57, 58, 50) in
  let b59 = wr(b58, 59, 109) in
  let b60 = wr(b59, 60, 34) in
  let b61 = wr(b60, 61, 10) in
  let v = validate_buf(b61, 62) in
  record_test(v, 28, (rd(v, 1025) != 0) ? 1 : 0);

fn test_29(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 109) in
  let b12 = wr(b11, 12, 112) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 117) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 101) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 97) in
  let b30 = wr(b29, 30, 109) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 95) in
  let b33 = wr(b32, 33, 116) in
  let b34 = wr(b33, 34, 101) in
  let b35 = wr(b34, 35, 109) in
  let b36 = wr(b35, 36, 112) in
  let b37 = wr(b36, 37, 108) in
  let b38 = wr(b37, 38, 97) in
  let b39 = wr(b38, 39, 116) in
  let b40 = wr(b39, 40, 101) in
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
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 115) in
  let b4 = wr(b3, 4, 119) in
  let b5 = wr(b4, 5, 111) in
  let b6 = wr(b5, 6, 114) in
  let b7 = wr(b6, 7, 100) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 108) in
  let b12 = wr(b11, 12, 105) in
  let b13 = wr(b12, 13, 99) in
  let b14 = wr(b13, 14, 121) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 61) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 97) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 10) in
  let b22 = wr(b21, 22, 112) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 115) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 119) in
  let b27 = wr(b26, 27, 111) in
  let b28 = wr(b27, 28, 114) in
  let b29 = wr(b28, 29, 100) in
  let b30 = wr(b29, 30, 95) in
  let b31 = wr(b30, 31, 112) in
  let b32 = wr(b31, 32, 111) in
  let b33 = wr(b32, 33, 108) in
  let b34 = wr(b33, 34, 105) in
  let b35 = wr(b34, 35, 99) in
  let b36 = wr(b35, 36, 121) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 61) in
  let b39 = wr(b38, 39, 32) in
  let b40 = wr(b39, 40, 34) in
  let b41 = wr(b40, 41, 98) in
  let b42 = wr(b41, 42, 34) in
  let b43 = wr(b42, 43, 10) in
  let v = validate_buf(b43, 44) in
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
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 98) in
  let b2 = wr(b1, 2, 95) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 61) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 49) in
  let b12 = wr(b11, 12, 50) in
  let b13 = wr(b12, 13, 55) in
  let b14 = wr(b13, 14, 46) in
  let b15 = wr(b14, 15, 48) in
  let b16 = wr(b15, 16, 46) in
  let b17 = wr(b16, 17, 48) in
  let b18 = wr(b17, 18, 46) in
  let b19 = wr(b18, 19, 49) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 10) in
  let v = validate_buf(b21, 22) in
  record_test(v, 33, (rd(v, 1025) != 0) ? 1 : 0);

fn test_34(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 113) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 95) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 118) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 112) in
  let b15 = wr(b14, 15, 103) in
  let b16 = wr(b15, 16, 120) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 10) in
  let v = validate_buf(b18, 19) in
  record_test(v, 34, (rd(v, 1025) != 0) ? 1 : 0);

fn test_35(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 105) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 95) in
  let b11 = wr(b10, 11, 112) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 111) in
  let b14 = wr(b13, 14, 108) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 61) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 49) in
  let b19 = wr(b18, 19, 48) in
  let b20 = wr(b19, 20, 10) in
  let v = validate_buf(b20, 21) in
  record_test(v, 35, (rd(v, 1025) != 0) ? 1 : 0);

fn test_36(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 13) in
  let b15 = wr(b14, 15, 117) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 101) in
  let b18 = wr(b17, 18, 114) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 109) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 61) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 98) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 10) in
  let v = validate_buf(b29, 30) in
  record_test(v, 36, (rd(v, 1025) != 0) ? 1 : 0);

fn test_37(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 0) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 10) in
  let v = validate_buf(b16, 17) in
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
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 108) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 103) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 110) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 109) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 61) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 127) in
  let b17 = wr(b16, 17, 98) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 10) in
  let v = validate_buf(b19, 20) in
  record_test(v, 39, (rd(v, 1025) != 0) ? 1 : 0);

fn test_40(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 117) in
  let b13 = wr(b12, 13, 110) in
  let b14 = wr(b13, 14, 116) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 114) in
  let b17 = wr(b16, 17, 109) in
  let b18 = wr(b17, 18, 105) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 100) in
  let b24 = wr(b23, 24, 10) in
  let v = validate_buf(b24, 25) in
  record_test(v, 40, (rd(v, 1025) != 0) ? 1 : 0);

fn test_41(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 109) in
  let b11 = wr(b10, 11, 105) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 110) in
  let b16 = wr(b15, 16, 103) in
  let b17 = wr(b16, 17, 95) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 113) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 10) in
  let v = validate_buf(b21, 22) in
  record_test(v, 41, (rd(v, 1025) != 0) ? 1 : 0);

fn test_42(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 10) in
  let b15 = wr(b14, 15, 125) in
  let b16 = wr(b15, 16, 10) in
  let v = validate_buf(b16, 17) in
  record_test(v, 42, (rd(v, 1025) != 0) ? 1 : 0);

fn test_43(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 109) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 10) in
  let v = validate_buf(b11, 12) in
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
  let h7 = wr(h6, 7943, 1447313985) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
