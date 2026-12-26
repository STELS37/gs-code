// Standalone pure-GS zero-libc HashiCorp Vault KMIP secrets engine .hcl config validator
// Subsystem: selfhost-pure-gs/integrations/vault-kmip-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;


fn match_item(s:ints, ks:int, kl:int) -> int =
  (kl == 4 && rd(s, ks + 0) == 107 && rd(s, ks + 1) == 109 && rd(s, ks + 2) == 105 && rd(s, ks + 3) == 112) ? 0 :
  (kl == 4 && rd(s, ks + 0) == 109 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 116 && rd(s, ks + 3) == 97) ? 1 :
  (kl == 9 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 101 && rd(s, ks + 4) == 109 && rd(s, ks + 5) == 101 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 114 && rd(s, ks + 8) == 121) ? 2 :
  (kl == 3 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 108 && rd(s, ks + 2) == 115) ? 3 :
  (kl == 5 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 99 && rd(s, ks + 2) == 111 && rd(s, ks + 3) == 112 && rd(s, ks + 4) == 101) ? 4 :
  (kl == 4 && rd(s, ks + 0) == 114 && rd(s, ks + 1) == 111 && rd(s, ks + 2) == 108 && rd(s, ks + 3) == 101) ? 5 :
  (kl == 12 && rd(s, ks + 0) == 108 && rd(s, ks + 1) == 105 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 116 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 110 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 97 && rd(s, ks + 8) == 100 && rd(s, ks + 9) == 100 && rd(s, ks + 10) == 114 && rd(s, ks + 11) == 115) ? 6 :
  (kl == 8 && rd(s, ks + 0) == 99 && rd(s, ks + 1) == 97 && rd(s, ks + 2) == 95 && rd(s, ks + 3) == 99 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 114 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 115) ? 7 :
  (kl == 16 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 114 && rd(s, ks + 3) == 118 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 114 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 104 && rd(s, ks + 8) == 111 && rd(s, ks + 9) == 115 && rd(s, ks + 10) == 116 && rd(s, ks + 11) == 110 && rd(s, ks + 12) == 97 && rd(s, ks + 13) == 109 && rd(s, ks + 14) == 101 && rd(s, ks + 15) == 115) ? 8 :
  (kl == 10 && rd(s, ks + 0) == 115 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 114 && rd(s, ks + 3) == 118 && rd(s, ks + 4) == 101 && rd(s, ks + 5) == 114 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 105 && rd(s, ks + 8) == 112 && rd(s, ks + 9) == 115) ? 9 :
  (kl == 15 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 108 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 99 && rd(s, ks + 5) == 97 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 107 && rd(s, ks + 8) == 101 && rd(s, ks + 9) == 121 && rd(s, ks + 10) == 95 && rd(s, ks + 11) == 116 && rd(s, ks + 12) == 121 && rd(s, ks + 13) == 112 && rd(s, ks + 14) == 101) ? 10 :
  (kl == 15 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 108 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 99 && rd(s, ks + 5) == 97 && rd(s, ks + 6) == 95 && rd(s, ks + 7) == 107 && rd(s, ks + 8) == 101 && rd(s, ks + 9) == 121 && rd(s, ks + 10) == 95 && rd(s, ks + 11) == 98 && rd(s, ks + 12) == 105 && rd(s, ks + 13) == 116 && rd(s, ks + 14) == 115) ? 11 :
  (kl == 15 && rd(s, ks + 0) == 116 && rd(s, ks + 1) == 108 && rd(s, ks + 2) == 115 && rd(s, ks + 3) == 95 && rd(s, ks + 4) == 109 && rd(s, ks + 5) == 105 && rd(s, ks + 6) == 110 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 118 && rd(s, ks + 9) == 101 && rd(s, ks + 10) == 114 && rd(s, ks + 11) == 115 && rd(s, ks + 12) == 105 && rd(s, ks + 13) == 111 && rd(s, ks + 14) == 110) ? 12 :
  (kl == 27 && rd(s, ks + 0) == 100 && rd(s, ks + 1) == 101 && rd(s, ks + 2) == 102 && rd(s, ks + 3) == 97 && rd(s, ks + 4) == 117 && rd(s, ks + 5) == 108 && rd(s, ks + 6) == 116 && rd(s, ks + 7) == 95 && rd(s, ks + 8) == 116 && rd(s, ks + 9) == 108 && rd(s, ks + 10) == 115 && rd(s, ks + 11) == 95 && rd(s, ks + 12) == 99 && rd(s, ks + 13) == 108 && rd(s, ks + 14) == 105 && rd(s, ks + 15) == 101 && rd(s, ks + 16) == 110 && rd(s, ks + 17) == 116 && rd(s, ks + 18) == 95 && rd(s, ks + 19) == 107 && rd(s, ks + 20) == 101 && rd(s, ks + 21) == 121 && rd(s, ks + 22) == 95 && rd(s, ks + 23) == 116 && rd(s, ks + 24) == 121 && rd(s, ks + 25) == 112 && rd(s, ks + 26) == 101) ? 13 :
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
  let w1 = wr(w0, 1, 109) in
  let w2 = wr(w1, 2, 105) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 116) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 105) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 95) in
  let w17 = wr(w16, 17, 118) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 105) in
  let w22 = wr(w21, 22, 111) in
  let w23 = wr(w22, 23, 110) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 61) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 108) in
  let w30 = wr(w29, 30, 115) in
  let w31 = wr(w30, 31, 49) in
  let w32 = wr(w31, 32, 50) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 10) in
  let w35 = wr(w34, 35, 125) in
  let w36 = wr(w35, 36, 10) in
  let res = validate_buf(w36, 37) in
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
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 118) in
  let w13 = wr(w12, 13, 101) in
  let w14 = wr(w13, 14, 114) in
  let w15 = wr(w14, 15, 95) in
  let w16 = wr(w15, 16, 104) in
  let w17 = wr(w16, 17, 111) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 110) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 109) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 107) in
  let w30 = wr(w29, 30, 109) in
  let w31 = wr(w30, 31, 105) in
  let w32 = wr(w31, 32, 112) in
  let w33 = wr(w32, 33, 46) in
  let w34 = wr(w33, 34, 108) in
  let w35 = wr(w34, 35, 111) in
  let w36 = wr(w35, 36, 99) in
  let w37 = wr(w36, 37, 97) in
  let w38 = wr(w37, 38, 108) in
  let w39 = wr(w38, 39, 34) in
  let w40 = wr(w39, 40, 10) in
  let w41 = wr(w40, 41, 125) in
  let w42 = wr(w41, 42, 10) in
  let res = validate_buf(w42, 43) in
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
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 108) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 95) in
  let w18 = wr(w17, 18, 99) in
  let w19 = wr(w18, 19, 97) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 107) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 121) in
  let w24 = wr(w23, 24, 95) in
  let w25 = wr(w24, 25, 98) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 50) in
  let w33 = wr(w32, 33, 48) in
  let w34 = wr(w33, 34, 52) in
  let w35 = wr(w34, 35, 56) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 125) in
  let w38 = wr(w37, 38, 10) in
  let res = validate_buf(w38, 39) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 3, ok);

fn test_4(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 123) in
  let w5 = wr(w4, 5, 10) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 99) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 95) in
  let w15 = wr(w14, 15, 107) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 121) in
  let w18 = wr(w17, 18, 95) in
  let w19 = wr(w18, 19, 116) in
  let w20 = wr(w19, 20, 121) in
  let w21 = wr(w20, 21, 112) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 61) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 114) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 97) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 10) in
  let w32 = wr(w31, 32, 125) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 4, ok);

fn test_5(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 104) in
  let w8 = wr(w7, 8, 111) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 118) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 117) in
  let w23 = wr(w22, 23, 108) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 46) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 110) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 114) in
  let w31 = wr(w30, 31, 110) in
  let w32 = wr(w31, 32, 97) in
  let w33 = wr(w32, 33, 108) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 10) in
  let res = validate_buf(w35, 36) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 5, ok);

fn test_6(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 49) in
  let w15 = wr(w14, 15, 48) in
  let w16 = wr(w15, 16, 46) in
  let w17 = wr(w16, 17, 48) in
  let w18 = wr(w17, 18, 46) in
  let w19 = wr(w18, 19, 48) in
  let w20 = wr(w19, 20, 46) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 48) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 10) in
  let res = validate_buf(w24, 25) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 6, ok);

fn test_7(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 99) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 107) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 121) in
  let w10 = wr(w9, 10, 95) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 121) in
  let w13 = wr(w12, 13, 112) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 99) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 10) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 108) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 95) in
  let w27 = wr(w26, 27, 99) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 95) in
  let w30 = wr(w29, 30, 107) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 121) in
  let w33 = wr(w32, 33, 95) in
  let w34 = wr(w33, 34, 98) in
  let w35 = wr(w34, 35, 105) in
  let w36 = wr(w35, 36, 116) in
  let w37 = wr(w36, 37, 115) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 61) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 50) in
  let w42 = wr(w41, 42, 53) in
  let w43 = wr(w42, 43, 54) in
  let w44 = wr(w43, 44, 10) in
  let w45 = wr(w44, 45, 116) in
  let w46 = wr(w45, 46, 108) in
  let w47 = wr(w46, 47, 115) in
  let w48 = wr(w47, 48, 95) in
  let w49 = wr(w48, 49, 109) in
  let w50 = wr(w49, 50, 105) in
  let w51 = wr(w50, 51, 110) in
  let w52 = wr(w51, 52, 95) in
  let w53 = wr(w52, 53, 118) in
  let w54 = wr(w53, 54, 101) in
  let w55 = wr(w54, 55, 114) in
  let w56 = wr(w55, 56, 115) in
  let w57 = wr(w56, 57, 105) in
  let w58 = wr(w57, 58, 111) in
  let w59 = wr(w58, 59, 110) in
  let w60 = wr(w59, 60, 32) in
  let w61 = wr(w60, 61, 61) in
  let w62 = wr(w61, 62, 32) in
  let w63 = wr(w62, 63, 34) in
  let w64 = wr(w63, 64, 116) in
  let w65 = wr(w64, 65, 108) in
  let w66 = wr(w65, 66, 115) in
  let w67 = wr(w66, 67, 49) in
  let w68 = wr(w67, 68, 51) in
  let w69 = wr(w68, 69, 34) in
  let w70 = wr(w69, 70, 10) in
  let w71 = wr(w70, 71, 100) in
  let w72 = wr(w71, 72, 101) in
  let w73 = wr(w72, 73, 102) in
  let w74 = wr(w73, 74, 97) in
  let w75 = wr(w74, 75, 117) in
  let w76 = wr(w75, 76, 108) in
  let w77 = wr(w76, 77, 116) in
  let w78 = wr(w77, 78, 95) in
  let w79 = wr(w78, 79, 116) in
  let w80 = wr(w79, 80, 108) in
  let w81 = wr(w80, 81, 115) in
  let w82 = wr(w81, 82, 95) in
  let w83 = wr(w82, 83, 99) in
  let w84 = wr(w83, 84, 108) in
  let w85 = wr(w84, 85, 105) in
  let w86 = wr(w85, 86, 101) in
  let w87 = wr(w86, 87, 110) in
  let w88 = wr(w87, 88, 116) in
  let w89 = wr(w88, 89, 95) in
  let w90 = wr(w89, 90, 107) in
  let w91 = wr(w90, 91, 101) in
  let w92 = wr(w91, 92, 121) in
  let w93 = wr(w92, 93, 95) in
  let w94 = wr(w93, 94, 116) in
  let w95 = wr(w94, 95, 121) in
  let w96 = wr(w95, 96, 112) in
  let w97 = wr(w96, 97, 101) in
  let w98 = wr(w97, 98, 32) in
  let w99 = wr(w98, 99, 61) in
  let w100 = wr(w99, 100, 32) in
  let w101 = wr(w100, 101, 34) in
  let w102 = wr(w101, 102, 114) in
  let w103 = wr(w102, 103, 115) in
  let w104 = wr(w103, 104, 97) in
  let w105 = wr(w104, 105, 34) in
  let w106 = wr(w105, 106, 10) in
  let res = validate_buf(w106, 107) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 7, ok);

fn test_8(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 99) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 123) in
  let w7 = wr(w6, 7, 10) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 101) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 118) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 95) in
  let w17 = wr(w16, 17, 105) in
  let w18 = wr(w17, 18, 112) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 49) in
  let w25 = wr(w24, 25, 50) in
  let w26 = wr(w25, 26, 55) in
  let w27 = wr(w26, 27, 46) in
  let w28 = wr(w27, 28, 48) in
  let w29 = wr(w28, 29, 46) in
  let w30 = wr(w29, 30, 48) in
  let w31 = wr(w30, 31, 46) in
  let w32 = wr(w31, 32, 49) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 10) in
  let w35 = wr(w34, 35, 125) in
  let w36 = wr(w35, 36, 10) in
  let res = validate_buf(w36, 37) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 8, ok);

fn test_9(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 99) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 49) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 114) in
  let w18 = wr(w17, 18, 118) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 112) in
  let w24 = wr(w23, 24, 115) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 49) in
  let w30 = wr(w29, 30, 48) in
  let w31 = wr(w30, 31, 46) in
  let w32 = wr(w31, 32, 48) in
  let w33 = wr(w32, 33, 46) in
  let w34 = wr(w33, 34, 48) in
  let w35 = wr(w34, 35, 46) in
  let w36 = wr(w35, 36, 49) in
  let w37 = wr(w36, 37, 34) in
  let w38 = wr(w37, 38, 10) in
  let w39 = wr(w38, 39, 125) in
  let w40 = wr(w39, 40, 10) in
  let w41 = wr(w40, 41, 115) in
  let w42 = wr(w41, 42, 99) in
  let w43 = wr(w42, 43, 111) in
  let w44 = wr(w43, 44, 112) in
  let w45 = wr(w44, 45, 101) in
  let w46 = wr(w45, 46, 32) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 115) in
  let w49 = wr(w48, 49, 50) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 123) in
  let w53 = wr(w52, 53, 10) in
  let w54 = wr(w53, 54, 32) in
  let w55 = wr(w54, 55, 32) in
  let w56 = wr(w55, 56, 115) in
  let w57 = wr(w56, 57, 101) in
  let w58 = wr(w57, 58, 114) in
  let w59 = wr(w58, 59, 118) in
  let w60 = wr(w59, 60, 101) in
  let w61 = wr(w60, 61, 114) in
  let w62 = wr(w61, 62, 95) in
  let w63 = wr(w62, 63, 105) in
  let w64 = wr(w63, 64, 112) in
  let w65 = wr(w64, 65, 115) in
  let w66 = wr(w65, 66, 32) in
  let w67 = wr(w66, 67, 61) in
  let w68 = wr(w67, 68, 32) in
  let w69 = wr(w68, 69, 34) in
  let w70 = wr(w69, 70, 49) in
  let w71 = wr(w70, 71, 48) in
  let w72 = wr(w71, 72, 46) in
  let w73 = wr(w72, 73, 48) in
  let w74 = wr(w73, 74, 46) in
  let w75 = wr(w74, 75, 48) in
  let w76 = wr(w75, 76, 46) in
  let w77 = wr(w76, 77, 50) in
  let w78 = wr(w77, 78, 34) in
  let w79 = wr(w78, 79, 10) in
  let w80 = wr(w79, 80, 125) in
  let w81 = wr(w80, 81, 10) in
  let res = validate_buf(w81, 82) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 9, ok);

fn test_10(s:ints) -> ints =
  let w0 = wr(s, 0, 114) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 34) in
  let w6 = wr(w5, 6, 114) in
  let w7 = wr(w6, 7, 49) in
  let w8 = wr(w7, 8, 34) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 123) in
  let w11 = wr(w10, 11, 10) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 108) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 95) in
  let w18 = wr(w17, 18, 109) in
  let w19 = wr(w18, 19, 105) in
  let w20 = wr(w19, 20, 110) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 118) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 105) in
  let w27 = wr(w26, 27, 111) in
  let w28 = wr(w27, 28, 110) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 116) in
  let w34 = wr(w33, 34, 108) in
  let w35 = wr(w34, 35, 115) in
  let w36 = wr(w35, 36, 49) in
  let w37 = wr(w36, 37, 50) in
  let w38 = wr(w37, 38, 34) in
  let w39 = wr(w38, 39, 10) in
  let w40 = wr(w39, 40, 125) in
  let w41 = wr(w40, 41, 10) in
  let w42 = wr(w41, 42, 114) in
  let w43 = wr(w42, 43, 111) in
  let w44 = wr(w43, 44, 108) in
  let w45 = wr(w44, 45, 101) in
  let w46 = wr(w45, 46, 32) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 114) in
  let w49 = wr(w48, 49, 50) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 123) in
  let w53 = wr(w52, 53, 10) in
  let w54 = wr(w53, 54, 32) in
  let w55 = wr(w54, 55, 32) in
  let w56 = wr(w55, 56, 116) in
  let w57 = wr(w56, 57, 108) in
  let w58 = wr(w57, 58, 115) in
  let w59 = wr(w58, 59, 95) in
  let w60 = wr(w59, 60, 109) in
  let w61 = wr(w60, 61, 105) in
  let w62 = wr(w61, 62, 110) in
  let w63 = wr(w62, 63, 95) in
  let w64 = wr(w63, 64, 118) in
  let w65 = wr(w64, 65, 101) in
  let w66 = wr(w65, 66, 114) in
  let w67 = wr(w66, 67, 115) in
  let w68 = wr(w67, 68, 105) in
  let w69 = wr(w68, 69, 111) in
  let w70 = wr(w69, 70, 110) in
  let w71 = wr(w70, 71, 32) in
  let w72 = wr(w71, 72, 61) in
  let w73 = wr(w72, 73, 32) in
  let w74 = wr(w73, 74, 34) in
  let w75 = wr(w74, 75, 116) in
  let w76 = wr(w75, 76, 108) in
  let w77 = wr(w76, 77, 115) in
  let w78 = wr(w77, 78, 49) in
  let w79 = wr(w78, 79, 51) in
  let w80 = wr(w79, 80, 34) in
  let w81 = wr(w80, 81, 10) in
  let w82 = wr(w81, 82, 125) in
  let w83 = wr(w82, 83, 10) in
  let res = validate_buf(w83, 84) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 10, ok);

fn test_11(s:ints) -> ints =
  let w0 = wr(s, 0, 108) in
  let w1 = wr(w0, 1, 105) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 116) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 97) in
  let w8 = wr(w7, 8, 100) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 97) in
  let w15 = wr(w14, 15, 49) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 123) in
  let w19 = wr(w18, 19, 10) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 115) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 118) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 114) in
  let w28 = wr(w27, 28, 95) in
  let w29 = wr(w28, 29, 105) in
  let w30 = wr(w29, 30, 112) in
  let w31 = wr(w30, 31, 115) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 61) in
  let w34 = wr(w33, 34, 32) in
  let w35 = wr(w34, 35, 34) in
  let w36 = wr(w35, 36, 48) in
  let w37 = wr(w36, 37, 46) in
  let w38 = wr(w37, 38, 48) in
  let w39 = wr(w38, 39, 46) in
  let w40 = wr(w39, 40, 48) in
  let w41 = wr(w40, 41, 46) in
  let w42 = wr(w41, 42, 48) in
  let w43 = wr(w42, 43, 34) in
  let w44 = wr(w43, 44, 10) in
  let w45 = wr(w44, 45, 125) in
  let w46 = wr(w45, 46, 10) in
  let w47 = wr(w46, 47, 108) in
  let w48 = wr(w47, 48, 105) in
  let w49 = wr(w48, 49, 115) in
  let w50 = wr(w49, 50, 116) in
  let w51 = wr(w50, 51, 101) in
  let w52 = wr(w51, 52, 110) in
  let w53 = wr(w52, 53, 95) in
  let w54 = wr(w53, 54, 97) in
  let w55 = wr(w54, 55, 100) in
  let w56 = wr(w55, 56, 100) in
  let w57 = wr(w56, 57, 114) in
  let w58 = wr(w57, 58, 115) in
  let w59 = wr(w58, 59, 32) in
  let w60 = wr(w59, 60, 34) in
  let w61 = wr(w60, 61, 97) in
  let w62 = wr(w61, 62, 50) in
  let w63 = wr(w62, 63, 34) in
  let w64 = wr(w63, 64, 32) in
  let w65 = wr(w64, 65, 123) in
  let w66 = wr(w65, 66, 10) in
  let w67 = wr(w66, 67, 32) in
  let w68 = wr(w67, 68, 32) in
  let w69 = wr(w68, 69, 115) in
  let w70 = wr(w69, 70, 101) in
  let w71 = wr(w70, 71, 114) in
  let w72 = wr(w71, 72, 118) in
  let w73 = wr(w72, 73, 101) in
  let w74 = wr(w73, 74, 114) in
  let w75 = wr(w74, 75, 95) in
  let w76 = wr(w75, 76, 105) in
  let w77 = wr(w76, 77, 112) in
  let w78 = wr(w77, 78, 115) in
  let w79 = wr(w78, 79, 32) in
  let w80 = wr(w79, 80, 61) in
  let w81 = wr(w80, 81, 32) in
  let w82 = wr(w81, 82, 34) in
  let w83 = wr(w82, 83, 49) in
  let w84 = wr(w83, 84, 50) in
  let w85 = wr(w84, 85, 55) in
  let w86 = wr(w85, 86, 46) in
  let w87 = wr(w86, 87, 48) in
  let w88 = wr(w87, 88, 46) in
  let w89 = wr(w88, 89, 48) in
  let w90 = wr(w89, 90, 46) in
  let w91 = wr(w90, 91, 49) in
  let w92 = wr(w91, 92, 34) in
  let w93 = wr(w92, 93, 10) in
  let w94 = wr(w93, 94, 125) in
  let w95 = wr(w94, 95, 10) in
  let res = validate_buf(w95, 96) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 11, ok);

fn test_12(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 95) in
  let w3 = wr(w2, 3, 99) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 49) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 108) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 95) in
  let w22 = wr(w21, 22, 99) in
  let w23 = wr(w22, 23, 97) in
  let w24 = wr(w23, 24, 95) in
  let w25 = wr(w24, 25, 107) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 121) in
  let w28 = wr(w27, 28, 95) in
  let w29 = wr(w28, 29, 116) in
  let w30 = wr(w29, 30, 121) in
  let w31 = wr(w30, 31, 112) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 61) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 34) in
  let w37 = wr(w36, 37, 114) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 97) in
  let w40 = wr(w39, 40, 34) in
  let w41 = wr(w40, 41, 10) in
  let w42 = wr(w41, 42, 125) in
  let w43 = wr(w42, 43, 10) in
  let w44 = wr(w43, 44, 99) in
  let w45 = wr(w44, 45, 97) in
  let w46 = wr(w45, 46, 95) in
  let w47 = wr(w46, 47, 99) in
  let w48 = wr(w47, 48, 101) in
  let w49 = wr(w48, 49, 114) in
  let w50 = wr(w49, 50, 116) in
  let w51 = wr(w50, 51, 115) in
  let w52 = wr(w51, 52, 32) in
  let w53 = wr(w52, 53, 34) in
  let w54 = wr(w53, 54, 99) in
  let w55 = wr(w54, 55, 50) in
  let w56 = wr(w55, 56, 34) in
  let w57 = wr(w56, 57, 32) in
  let w58 = wr(w57, 58, 123) in
  let w59 = wr(w58, 59, 10) in
  let w60 = wr(w59, 60, 32) in
  let w61 = wr(w60, 61, 32) in
  let w62 = wr(w61, 62, 116) in
  let w63 = wr(w62, 63, 108) in
  let w64 = wr(w63, 64, 115) in
  let w65 = wr(w64, 65, 95) in
  let w66 = wr(w65, 66, 99) in
  let w67 = wr(w66, 67, 97) in
  let w68 = wr(w67, 68, 95) in
  let w69 = wr(w68, 69, 107) in
  let w70 = wr(w69, 70, 101) in
  let w71 = wr(w70, 71, 121) in
  let w72 = wr(w71, 72, 95) in
  let w73 = wr(w72, 73, 116) in
  let w74 = wr(w73, 74, 121) in
  let w75 = wr(w74, 75, 112) in
  let w76 = wr(w75, 76, 101) in
  let w77 = wr(w76, 77, 32) in
  let w78 = wr(w77, 78, 61) in
  let w79 = wr(w78, 79, 32) in
  let w80 = wr(w79, 80, 34) in
  let w81 = wr(w80, 81, 101) in
  let w82 = wr(w81, 82, 99) in
  let w83 = wr(w82, 83, 34) in
  let w84 = wr(w83, 84, 10) in
  let w85 = wr(w84, 85, 125) in
  let w86 = wr(w85, 86, 10) in
  let res = validate_buf(w86, 87) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 12, ok);

fn test_13(s:ints) -> ints =
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 109) in
  let w2 = wr(w1, 2, 105) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 116) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 115) in
  let w12 = wr(w11, 12, 95) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 105) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 95) in
  let w17 = wr(w16, 17, 118) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 105) in
  let w22 = wr(w21, 22, 111) in
  let w23 = wr(w22, 23, 110) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 61) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 116) in
  let w29 = wr(w28, 29, 108) in
  let w30 = wr(w29, 30, 115) in
  let w31 = wr(w30, 31, 49) in
  let w32 = wr(w31, 32, 50) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 10) in
  let w35 = wr(w34, 35, 125) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 109) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 116) in
  let w40 = wr(w39, 40, 97) in
  let w41 = wr(w40, 41, 32) in
  let w42 = wr(w41, 42, 123) in
  let w43 = wr(w42, 43, 10) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 115) in
  let w47 = wr(w46, 47, 101) in
  let w48 = wr(w47, 48, 114) in
  let w49 = wr(w48, 49, 118) in
  let w50 = wr(w49, 50, 101) in
  let w51 = wr(w50, 51, 114) in
  let w52 = wr(w51, 52, 95) in
  let w53 = wr(w52, 53, 104) in
  let w54 = wr(w53, 54, 111) in
  let w55 = wr(w54, 55, 115) in
  let w56 = wr(w55, 56, 116) in
  let w57 = wr(w56, 57, 110) in
  let w58 = wr(w57, 58, 97) in
  let w59 = wr(w58, 59, 109) in
  let w60 = wr(w59, 60, 101) in
  let w61 = wr(w60, 61, 115) in
  let w62 = wr(w61, 62, 32) in
  let w63 = wr(w62, 63, 61) in
  let w64 = wr(w63, 64, 32) in
  let w65 = wr(w64, 65, 34) in
  let w66 = wr(w65, 66, 104) in
  let w67 = wr(w66, 67, 34) in
  let w68 = wr(w67, 68, 10) in
  let w69 = wr(w68, 69, 125) in
  let w70 = wr(w69, 70, 10) in
  let w71 = wr(w70, 71, 116) in
  let w72 = wr(w71, 72, 101) in
  let w73 = wr(w72, 73, 108) in
  let w74 = wr(w73, 74, 101) in
  let w75 = wr(w74, 75, 109) in
  let w76 = wr(w75, 76, 101) in
  let w77 = wr(w76, 77, 116) in
  let w78 = wr(w77, 78, 114) in
  let w79 = wr(w78, 79, 121) in
  let w80 = wr(w79, 80, 32) in
  let w81 = wr(w80, 81, 123) in
  let w82 = wr(w81, 82, 10) in
  let w83 = wr(w82, 83, 32) in
  let w84 = wr(w83, 84, 32) in
  let w85 = wr(w84, 85, 116) in
  let w86 = wr(w85, 86, 108) in
  let w87 = wr(w86, 87, 115) in
  let w88 = wr(w87, 88, 95) in
  let w89 = wr(w88, 89, 99) in
  let w90 = wr(w89, 90, 97) in
  let w91 = wr(w90, 91, 95) in
  let w92 = wr(w91, 92, 107) in
  let w93 = wr(w92, 93, 101) in
  let w94 = wr(w93, 94, 121) in
  let w95 = wr(w94, 95, 95) in
  let w96 = wr(w95, 96, 98) in
  let w97 = wr(w96, 97, 105) in
  let w98 = wr(w97, 98, 116) in
  let w99 = wr(w98, 99, 115) in
  let w100 = wr(w99, 100, 32) in
  let w101 = wr(w100, 101, 61) in
  let w102 = wr(w101, 102, 32) in
  let w103 = wr(w102, 103, 50) in
  let w104 = wr(w103, 104, 48) in
  let w105 = wr(w104, 105, 52) in
  let w106 = wr(w105, 106, 56) in
  let w107 = wr(w106, 107, 10) in
  let w108 = wr(w107, 108, 125) in
  let w109 = wr(w108, 109, 10) in
  let w110 = wr(w109, 110, 116) in
  let w111 = wr(w110, 111, 108) in
  let w112 = wr(w111, 112, 115) in
  let w113 = wr(w112, 113, 32) in
  let w114 = wr(w113, 114, 123) in
  let w115 = wr(w114, 115, 10) in
  let w116 = wr(w115, 116, 32) in
  let w117 = wr(w116, 117, 32) in
  let w118 = wr(w117, 118, 116) in
  let w119 = wr(w118, 119, 108) in
  let w120 = wr(w119, 120, 115) in
  let w121 = wr(w120, 121, 95) in
  let w122 = wr(w121, 122, 99) in
  let w123 = wr(w122, 123, 97) in
  let w124 = wr(w123, 124, 95) in
  let w125 = wr(w124, 125, 107) in
  let w126 = wr(w125, 126, 101) in
  let w127 = wr(w126, 127, 121) in
  let w128 = wr(w127, 128, 95) in
  let w129 = wr(w128, 129, 116) in
  let w130 = wr(w129, 130, 121) in
  let w131 = wr(w130, 131, 112) in
  let w132 = wr(w131, 132, 101) in
  let w133 = wr(w132, 133, 32) in
  let w134 = wr(w133, 134, 61) in
  let w135 = wr(w134, 135, 32) in
  let w136 = wr(w135, 136, 34) in
  let w137 = wr(w136, 137, 114) in
  let w138 = wr(w137, 138, 115) in
  let w139 = wr(w138, 139, 97) in
  let w140 = wr(w139, 140, 34) in
  let w141 = wr(w140, 141, 10) in
  let w142 = wr(w141, 142, 125) in
  let w143 = wr(w142, 143, 10) in
  let res = validate_buf(w143, 144) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 13, ok);

fn test_14(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 99) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 34) in
  let w7 = wr(w6, 7, 97) in
  let w8 = wr(w7, 8, 34) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 123) in
  let w11 = wr(w10, 11, 125) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 114) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 108) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 123) in
  let w19 = wr(w18, 19, 125) in
  let w20 = wr(w19, 20, 10) in
  let w21 = wr(w20, 21, 108) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 110) in
  let w27 = wr(w26, 27, 95) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 100) in
  let w31 = wr(w30, 31, 114) in
  let w32 = wr(w31, 32, 115) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 108) in
  let w36 = wr(w35, 36, 34) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 123) in
  let w39 = wr(w38, 39, 125) in
  let w40 = wr(w39, 40, 10) in
  let w41 = wr(w40, 41, 99) in
  let w42 = wr(w41, 42, 97) in
  let w43 = wr(w42, 43, 95) in
  let w44 = wr(w43, 44, 99) in
  let w45 = wr(w44, 45, 101) in
  let w46 = wr(w45, 46, 114) in
  let w47 = wr(w46, 47, 116) in
  let w48 = wr(w47, 48, 115) in
  let w49 = wr(w48, 49, 32) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 99) in
  let w52 = wr(w51, 52, 34) in
  let w53 = wr(w52, 53, 32) in
  let w54 = wr(w53, 54, 123) in
  let w55 = wr(w54, 55, 125) in
  let w56 = wr(w55, 56, 10) in
  let res = validate_buf(w56, 57) in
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
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 114) in
  let w17 = wr(w16, 17, 118) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 104) in
  let w22 = wr(w21, 22, 111) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 110) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 109) in
  let w28 = wr(w27, 28, 101) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 61) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 107) in
  let w35 = wr(w34, 35, 49) in
  let w36 = wr(w35, 36, 34) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 35) in
  let w39 = wr(w38, 39, 32) in
  let w40 = wr(w39, 40, 105) in
  let w41 = wr(w40, 41, 110) in
  let w42 = wr(w41, 42, 108) in
  let w43 = wr(w42, 43, 105) in
  let w44 = wr(w43, 44, 110) in
  let w45 = wr(w44, 45, 101) in
  let w46 = wr(w45, 46, 10) in
  let w47 = wr(w46, 47, 47) in
  let w48 = wr(w47, 48, 47) in
  let w49 = wr(w48, 49, 32) in
  let w50 = wr(w49, 50, 115) in
  let w51 = wr(w50, 51, 108) in
  let w52 = wr(w51, 52, 97) in
  let w53 = wr(w52, 53, 115) in
  let w54 = wr(w53, 54, 104) in
  let w55 = wr(w54, 55, 32) in
  let w56 = wr(w55, 56, 99) in
  let w57 = wr(w56, 57, 111) in
  let w58 = wr(w57, 58, 109) in
  let w59 = wr(w58, 59, 109) in
  let w60 = wr(w59, 60, 101) in
  let w61 = wr(w60, 61, 110) in
  let w62 = wr(w61, 62, 116) in
  let w63 = wr(w62, 63, 10) in
  let w64 = wr(w63, 64, 116) in
  let w65 = wr(w64, 65, 108) in
  let w66 = wr(w65, 66, 115) in
  let w67 = wr(w66, 67, 95) in
  let w68 = wr(w67, 68, 99) in
  let w69 = wr(w68, 69, 97) in
  let w70 = wr(w69, 70, 95) in
  let w71 = wr(w70, 71, 107) in
  let w72 = wr(w71, 72, 101) in
  let w73 = wr(w72, 73, 121) in
  let w74 = wr(w73, 74, 95) in
  let w75 = wr(w74, 75, 98) in
  let w76 = wr(w75, 76, 105) in
  let w77 = wr(w76, 77, 116) in
  let w78 = wr(w77, 78, 115) in
  let w79 = wr(w78, 79, 32) in
  let w80 = wr(w79, 80, 61) in
  let w81 = wr(w80, 81, 32) in
  let w82 = wr(w81, 82, 52) in
  let w83 = wr(w82, 83, 48) in
  let w84 = wr(w83, 84, 57) in
  let w85 = wr(w84, 85, 54) in
  let w86 = wr(w85, 86, 10) in
  let res = validate_buf(w86, 87) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 15, ok);

fn test_16(s:ints) -> ints =
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 109) in
  let w2 = wr(w1, 2, 105) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 13) in
  let w7 = wr(w6, 7, 10) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 108) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 95) in
  let w14 = wr(w13, 14, 109) in
  let w15 = wr(w14, 15, 105) in
  let w16 = wr(w15, 16, 110) in
  let w17 = wr(w16, 17, 95) in
  let w18 = wr(w17, 18, 118) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 111) in
  let w24 = wr(w23, 24, 110) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 116) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 115) in
  let w32 = wr(w31, 32, 49) in
  let w33 = wr(w32, 33, 51) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 13) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 125) in
  let w38 = wr(w37, 38, 13) in
  let w39 = wr(w38, 39, 10) in
  let res = validate_buf(w39, 40) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 16, ok);

fn test_17(s:ints) -> ints =
  let w0 = wr(s, 0, 9) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 115) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 118) in
  let w7 = wr(w6, 7, 101) in
  let w8 = wr(w7, 8, 114) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 105) in
  let w11 = wr(w10, 11, 112) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 61) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 34) in
  let w17 = wr(w16, 17, 49) in
  let w18 = wr(w17, 18, 48) in
  let w19 = wr(w18, 19, 46) in
  let w20 = wr(w19, 20, 49) in
  let w21 = wr(w20, 21, 46) in
  let w22 = wr(w21, 22, 50) in
  let w23 = wr(w22, 23, 46) in
  let w24 = wr(w23, 24, 51) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 10) in
  let w27 = wr(w26, 27, 9) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 116) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 115) in
  let w33 = wr(w32, 33, 95) in
  let w34 = wr(w33, 34, 99) in
  let w35 = wr(w34, 35, 97) in
  let w36 = wr(w35, 36, 95) in
  let w37 = wr(w36, 37, 107) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 121) in
  let w40 = wr(w39, 40, 95) in
  let w41 = wr(w40, 41, 116) in
  let w42 = wr(w41, 42, 121) in
  let w43 = wr(w42, 43, 112) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 61) in
  let w47 = wr(w46, 47, 32) in
  let w48 = wr(w47, 48, 34) in
  let w49 = wr(w48, 49, 101) in
  let w50 = wr(w49, 50, 99) in
  let w51 = wr(w50, 51, 34) in
  let w52 = wr(w51, 52, 10) in
  let res = validate_buf(w52, 53) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 17, ok);

fn test_18(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 104) in
  let w8 = wr(w7, 8, 111) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 113) in
  let w21 = wr(w20, 21, 117) in
  let w22 = wr(w21, 22, 111) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 100) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 92) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 107) in
  let w30 = wr(w29, 30, 109) in
  let w31 = wr(w30, 31, 105) in
  let w32 = wr(w31, 32, 112) in
  let w33 = wr(w32, 33, 92) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 32) in
  let w36 = wr(w35, 36, 104) in
  let w37 = wr(w36, 37, 111) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 116) in
  let w40 = wr(w39, 40, 34) in
  let w41 = wr(w40, 41, 10) in
  let res = validate_buf(w41, 42) in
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
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 49) in
  let w15 = wr(w14, 15, 50) in
  let w16 = wr(w15, 16, 55) in
  let w17 = wr(w16, 17, 46) in
  let w18 = wr(w17, 18, 48) in
  let w19 = wr(w18, 19, 46) in
  let w20 = wr(w19, 20, 48) in
  let w21 = wr(w20, 21, 46) in
  let w22 = wr(w21, 22, 49) in
  let w23 = wr(w22, 23, 34) in
  let res = validate_buf(w23, 24) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 20, ok);

fn test_21(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 104) in
  let w8 = wr(w7, 8, 111) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 107) in
  let w21 = wr(w20, 21, 109) in
  let w22 = wr(w21, 22, 105) in
  let w23 = wr(w22, 23, 112) in
  let w24 = wr(w23, 24, 46) in
  let w25 = wr(w24, 25, 101) in
  let w26 = wr(w25, 26, 120) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 109) in
  let w29 = wr(w28, 29, 112) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let w34 = wr(w33, 34, 115) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 114) in
  let w37 = wr(w36, 37, 118) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 114) in
  let w40 = wr(w39, 40, 95) in
  let w41 = wr(w40, 41, 105) in
  let w42 = wr(w41, 42, 112) in
  let w43 = wr(w42, 43, 115) in
  let w44 = wr(w43, 44, 32) in
  let w45 = wr(w44, 45, 61) in
  let w46 = wr(w45, 46, 32) in
  let w47 = wr(w46, 47, 34) in
  let w48 = wr(w47, 48, 49) in
  let w49 = wr(w48, 49, 48) in
  let w50 = wr(w49, 50, 46) in
  let w51 = wr(w50, 51, 48) in
  let w52 = wr(w51, 52, 46) in
  let w53 = wr(w52, 53, 48) in
  let w54 = wr(w53, 54, 46) in
  let w55 = wr(w54, 55, 53) in
  let w56 = wr(w55, 56, 34) in
  let w57 = wr(w56, 57, 10) in
  let w58 = wr(w57, 58, 116) in
  let w59 = wr(w58, 59, 108) in
  let w60 = wr(w59, 60, 115) in
  let w61 = wr(w60, 61, 95) in
  let w62 = wr(w61, 62, 99) in
  let w63 = wr(w62, 63, 97) in
  let w64 = wr(w63, 64, 95) in
  let w65 = wr(w64, 65, 107) in
  let w66 = wr(w65, 66, 101) in
  let w67 = wr(w66, 67, 121) in
  let w68 = wr(w67, 68, 95) in
  let w69 = wr(w68, 69, 116) in
  let w70 = wr(w69, 70, 121) in
  let w71 = wr(w70, 71, 112) in
  let w72 = wr(w71, 72, 101) in
  let w73 = wr(w72, 73, 32) in
  let w74 = wr(w73, 74, 61) in
  let w75 = wr(w74, 75, 32) in
  let w76 = wr(w75, 76, 34) in
  let w77 = wr(w76, 77, 114) in
  let w78 = wr(w77, 78, 115) in
  let w79 = wr(w78, 79, 97) in
  let w80 = wr(w79, 80, 34) in
  let w81 = wr(w80, 81, 10) in
  let w82 = wr(w81, 82, 116) in
  let w83 = wr(w82, 83, 108) in
  let w84 = wr(w83, 84, 115) in
  let w85 = wr(w84, 85, 95) in
  let w86 = wr(w85, 86, 99) in
  let w87 = wr(w86, 87, 97) in
  let w88 = wr(w87, 88, 95) in
  let w89 = wr(w88, 89, 107) in
  let w90 = wr(w89, 90, 101) in
  let w91 = wr(w90, 91, 121) in
  let w92 = wr(w91, 92, 95) in
  let w93 = wr(w92, 93, 98) in
  let w94 = wr(w93, 94, 105) in
  let w95 = wr(w94, 95, 116) in
  let w96 = wr(w95, 96, 115) in
  let w97 = wr(w96, 97, 32) in
  let w98 = wr(w97, 98, 61) in
  let w99 = wr(w98, 99, 32) in
  let w100 = wr(w99, 100, 50) in
  let w101 = wr(w100, 101, 48) in
  let w102 = wr(w101, 102, 52) in
  let w103 = wr(w102, 103, 56) in
  let w104 = wr(w103, 104, 10) in
  let w105 = wr(w104, 105, 116) in
  let w106 = wr(w105, 106, 108) in
  let w107 = wr(w106, 107, 115) in
  let w108 = wr(w107, 108, 95) in
  let w109 = wr(w108, 109, 109) in
  let w110 = wr(w109, 110, 105) in
  let w111 = wr(w110, 111, 110) in
  let w112 = wr(w111, 112, 95) in
  let w113 = wr(w112, 113, 118) in
  let w114 = wr(w113, 114, 101) in
  let w115 = wr(w114, 115, 114) in
  let w116 = wr(w115, 116, 115) in
  let w117 = wr(w116, 117, 105) in
  let w118 = wr(w117, 118, 111) in
  let w119 = wr(w118, 119, 110) in
  let w120 = wr(w119, 120, 32) in
  let w121 = wr(w120, 121, 61) in
  let w122 = wr(w121, 122, 32) in
  let w123 = wr(w122, 123, 34) in
  let w124 = wr(w123, 124, 116) in
  let w125 = wr(w124, 125, 108) in
  let w126 = wr(w125, 126, 115) in
  let w127 = wr(w126, 127, 49) in
  let w128 = wr(w127, 128, 50) in
  let w129 = wr(w128, 129, 34) in
  let w130 = wr(w129, 130, 10) in
  let w131 = wr(w130, 131, 100) in
  let w132 = wr(w131, 132, 101) in
  let w133 = wr(w132, 133, 102) in
  let w134 = wr(w133, 134, 97) in
  let w135 = wr(w134, 135, 117) in
  let w136 = wr(w135, 136, 108) in
  let w137 = wr(w136, 137, 116) in
  let w138 = wr(w137, 138, 95) in
  let w139 = wr(w138, 139, 116) in
  let w140 = wr(w139, 140, 108) in
  let w141 = wr(w140, 141, 115) in
  let w142 = wr(w141, 142, 95) in
  let w143 = wr(w142, 143, 99) in
  let w144 = wr(w143, 144, 108) in
  let w145 = wr(w144, 145, 105) in
  let w146 = wr(w145, 146, 101) in
  let w147 = wr(w146, 147, 110) in
  let w148 = wr(w147, 148, 116) in
  let w149 = wr(w148, 149, 95) in
  let w150 = wr(w149, 150, 107) in
  let w151 = wr(w150, 151, 101) in
  let w152 = wr(w151, 152, 121) in
  let w153 = wr(w152, 153, 95) in
  let w154 = wr(w153, 154, 116) in
  let w155 = wr(w154, 155, 121) in
  let w156 = wr(w155, 156, 112) in
  let w157 = wr(w156, 157, 101) in
  let w158 = wr(w157, 158, 32) in
  let w159 = wr(w158, 159, 61) in
  let w160 = wr(w159, 160, 32) in
  let w161 = wr(w160, 161, 34) in
  let w162 = wr(w161, 162, 101) in
  let w163 = wr(w162, 163, 99) in
  let w164 = wr(w163, 164, 34) in
  let w165 = wr(w164, 165, 10) in
  let res = validate_buf(w165, 166) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 21, ok);

fn test_22(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 99) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 101) in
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
  let w36 = wr(w35, 36, 116) in
  let w37 = wr(w36, 37, 108) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 95) in
  let w40 = wr(w39, 40, 109) in
  let w41 = wr(w40, 41, 105) in
  let w42 = wr(w41, 42, 110) in
  let w43 = wr(w42, 43, 95) in
  let w44 = wr(w43, 44, 118) in
  let w45 = wr(w44, 45, 101) in
  let w46 = wr(w45, 46, 114) in
  let w47 = wr(w46, 47, 115) in
  let w48 = wr(w47, 48, 105) in
  let w49 = wr(w48, 49, 111) in
  let w50 = wr(w49, 50, 110) in
  let w51 = wr(w50, 51, 32) in
  let w52 = wr(w51, 52, 61) in
  let w53 = wr(w52, 53, 32) in
  let w54 = wr(w53, 54, 34) in
  let w55 = wr(w54, 55, 116) in
  let w56 = wr(w55, 56, 108) in
  let w57 = wr(w56, 57, 115) in
  let w58 = wr(w57, 58, 49) in
  let w59 = wr(w58, 59, 51) in
  let w60 = wr(w59, 60, 34) in
  let w61 = wr(w60, 61, 10) in
  let w62 = wr(w61, 62, 125) in
  let w63 = wr(w62, 63, 10) in
  let res = validate_buf(w63, 64) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 22, ok);

fn test_23(s:ints) -> ints =
  let w0 = wr(s, 0, 114) in
  let w1 = wr(w0, 1, 111) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 102) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 117) in
  let w14 = wr(w13, 14, 108) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 95) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 108) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 95) in
  let w21 = wr(w20, 21, 99) in
  let w22 = wr(w21, 22, 108) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 110) in
  let w26 = wr(w25, 26, 116) in
  let w27 = wr(w26, 27, 95) in
  let w28 = wr(w27, 28, 107) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 121) in
  let w31 = wr(w30, 31, 95) in
  let w32 = wr(w31, 32, 116) in
  let w33 = wr(w32, 33, 121) in
  let w34 = wr(w33, 34, 112) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 32) in
  let w37 = wr(w36, 37, 61) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 34) in
  let w40 = wr(w39, 40, 114) in
  let w41 = wr(w40, 41, 115) in
  let w42 = wr(w41, 42, 97) in
  let w43 = wr(w42, 43, 34) in
  let w44 = wr(w43, 44, 10) in
  let w45 = wr(w44, 45, 125) in
  let w46 = wr(w45, 46, 10) in
  let res = validate_buf(w46, 47) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 23, ok);

fn test_24(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 95) in
  let w3 = wr(w2, 3, 99) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 123) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 108) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 95) in
  let w17 = wr(w16, 17, 99) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 95) in
  let w20 = wr(w19, 20, 107) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 121) in
  let w23 = wr(w22, 23, 95) in
  let w24 = wr(w23, 24, 98) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 116) in
  let w27 = wr(w26, 27, 115) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 61) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 51) in
  let w32 = wr(w31, 32, 56) in
  let w33 = wr(w32, 33, 52) in
  let w34 = wr(w33, 34, 10) in
  let w35 = wr(w34, 35, 125) in
  let w36 = wr(w35, 36, 10) in
  let res = validate_buf(w36, 37) in
  let ok = rd(res, 1036) == 1 ? 1 : 0 in
  record_test(res, 24, ok);

fn test_25(s:ints) -> ints =
  let w0 = wr(s, 0, 107) in
  let w1 = wr(w0, 1, 109) in
  let w2 = wr(w1, 2, 105) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 123) in
  let w6 = wr(w5, 6, 125) in
  let w7 = wr(w6, 7, 10) in
  let w8 = wr(w7, 8, 107) in
  let w9 = wr(w8, 9, 109) in
  let w10 = wr(w9, 10, 105) in
  let w11 = wr(w10, 11, 112) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 123) in
  let w14 = wr(w13, 14, 125) in
  let w15 = wr(w14, 15, 10) in
  let res = validate_buf(w15, 16) in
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
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 123) in
  let w5 = wr(w4, 5, 125) in
  let w6 = wr(w5, 6, 10) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 125) in
  let w13 = wr(w12, 13, 10) in
  let res = validate_buf(w13, 14) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 28, ok);

fn test_29(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 104) in
  let w8 = wr(w7, 8, 111) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 110) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 61) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 34) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 10) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 118) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 114) in
  let w29 = wr(w28, 29, 95) in
  let w30 = wr(w29, 30, 104) in
  let w31 = wr(w30, 31, 111) in
  let w32 = wr(w31, 32, 115) in
  let w33 = wr(w32, 33, 116) in
  let w34 = wr(w33, 34, 110) in
  let w35 = wr(w34, 35, 97) in
  let w36 = wr(w35, 36, 109) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 115) in
  let w39 = wr(w38, 39, 32) in
  let w40 = wr(w39, 40, 61) in
  let w41 = wr(w40, 41, 32) in
  let w42 = wr(w41, 42, 34) in
  let w43 = wr(w42, 43, 98) in
  let w44 = wr(w43, 44, 34) in
  let w45 = wr(w44, 45, 10) in
  let res = validate_buf(w45, 46) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 29, ok);

fn test_30(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 97) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 115) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 118) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 114) in
  let w23 = wr(w22, 23, 95) in
  let w24 = wr(w23, 24, 105) in
  let w25 = wr(w24, 25, 112) in
  let w26 = wr(w25, 26, 115) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 61) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 98) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 30, ok);

fn test_31(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 99) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 107) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 121) in
  let w10 = wr(w9, 10, 95) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 121) in
  let w13 = wr(w12, 13, 112) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 10) in
  let w24 = wr(w23, 24, 116) in
  let w25 = wr(w24, 25, 108) in
  let w26 = wr(w25, 26, 115) in
  let w27 = wr(w26, 27, 95) in
  let w28 = wr(w27, 28, 99) in
  let w29 = wr(w28, 29, 97) in
  let w30 = wr(w29, 30, 95) in
  let w31 = wr(w30, 31, 107) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 121) in
  let w34 = wr(w33, 34, 95) in
  let w35 = wr(w34, 35, 116) in
  let w36 = wr(w35, 36, 121) in
  let w37 = wr(w36, 37, 112) in
  let w38 = wr(w37, 38, 101) in
  let w39 = wr(w38, 39, 32) in
  let w40 = wr(w39, 40, 61) in
  let w41 = wr(w40, 41, 32) in
  let w42 = wr(w41, 42, 34) in
  let w43 = wr(w42, 43, 101) in
  let w44 = wr(w43, 44, 99) in
  let w45 = wr(w44, 45, 34) in
  let w46 = wr(w45, 46, 10) in
  let res = validate_buf(w46, 47) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 31, ok);

fn test_32(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 95) in
  let w4 = wr(w3, 4, 99) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 107) in
  let w8 = wr(w7, 8, 101) in
  let w9 = wr(w8, 9, 121) in
  let w10 = wr(w9, 10, 95) in
  let w11 = wr(w10, 11, 98) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 50) in
  let w19 = wr(w18, 19, 48) in
  let w20 = wr(w19, 20, 52) in
  let w21 = wr(w20, 21, 56) in
  let w22 = wr(w21, 22, 10) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 108) in
  let w25 = wr(w24, 25, 115) in
  let w26 = wr(w25, 26, 95) in
  let w27 = wr(w26, 27, 99) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 95) in
  let w30 = wr(w29, 30, 107) in
  let w31 = wr(w30, 31, 101) in
  let w32 = wr(w31, 32, 121) in
  let w33 = wr(w32, 33, 95) in
  let w34 = wr(w33, 34, 98) in
  let w35 = wr(w34, 35, 105) in
  let w36 = wr(w35, 36, 116) in
  let w37 = wr(w36, 37, 115) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 61) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 52) in
  let w42 = wr(w41, 42, 48) in
  let w43 = wr(w42, 43, 57) in
  let w44 = wr(w43, 44, 54) in
  let w45 = wr(w44, 45, 10) in
  let res = validate_buf(w45, 46) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 32, ok);

fn test_33(s:ints) -> ints =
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
  record_test(res, 33, ok);

fn test_34(s:ints) -> ints =
  let w0 = wr(s, 0, 100) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 102) in
  let w3 = wr(w2, 3, 97) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 108) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 99) in
  let w13 = wr(w12, 13, 108) in
  let w14 = wr(w13, 14, 105) in
  let w15 = wr(w14, 15, 101) in
  let w16 = wr(w15, 16, 110) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 95) in
  let w19 = wr(w18, 19, 107) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 121) in
  let w22 = wr(w21, 22, 95) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 121) in
  let w25 = wr(w24, 25, 112) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 61) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 114) in
  let w32 = wr(w31, 32, 115) in
  let w33 = wr(w32, 33, 97) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 10) in
  let w36 = wr(w35, 36, 100) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 102) in
  let w39 = wr(w38, 39, 97) in
  let w40 = wr(w39, 40, 117) in
  let w41 = wr(w40, 41, 108) in
  let w42 = wr(w41, 42, 116) in
  let w43 = wr(w42, 43, 95) in
  let w44 = wr(w43, 44, 116) in
  let w45 = wr(w44, 45, 108) in
  let w46 = wr(w45, 46, 115) in
  let w47 = wr(w46, 47, 95) in
  let w48 = wr(w47, 48, 99) in
  let w49 = wr(w48, 49, 108) in
  let w50 = wr(w49, 50, 105) in
  let w51 = wr(w50, 51, 101) in
  let w52 = wr(w51, 52, 110) in
  let w53 = wr(w52, 53, 116) in
  let w54 = wr(w53, 54, 95) in
  let w55 = wr(w54, 55, 107) in
  let w56 = wr(w55, 56, 101) in
  let w57 = wr(w56, 57, 121) in
  let w58 = wr(w57, 58, 95) in
  let w59 = wr(w58, 59, 116) in
  let w60 = wr(w59, 60, 121) in
  let w61 = wr(w60, 61, 112) in
  let w62 = wr(w61, 62, 101) in
  let w63 = wr(w62, 63, 32) in
  let w64 = wr(w63, 64, 61) in
  let w65 = wr(w64, 65, 32) in
  let w66 = wr(w65, 66, 34) in
  let w67 = wr(w66, 67, 101) in
  let w68 = wr(w67, 68, 99) in
  let w69 = wr(w68, 69, 34) in
  let w70 = wr(w69, 70, 10) in
  let res = validate_buf(w70, 71) in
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
  let w1 = wr(w0, 1, 109) in
  let w2 = wr(w1, 2, 105) in
  let w3 = wr(w2, 3, 112) in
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
  record_test(res, 37, ok);

fn test_38(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 108) in
  let w2 = wr(w1, 2, 115) in
  let w3 = wr(w2, 3, 32) in
  let w4 = wr(w3, 4, 123) in
  let w5 = wr(w4, 5, 10) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 115) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 109) in
  let w13 = wr(w12, 13, 105) in
  let w14 = wr(w13, 14, 110) in
  let w15 = wr(w14, 15, 95) in
  let w16 = wr(w15, 16, 118) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 114) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 105) in
  let w21 = wr(w20, 21, 111) in
  let w22 = wr(w21, 22, 110) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 61) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 108) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 49) in
  let w31 = wr(w30, 31, 50) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 38, ok);

fn test_39(s:ints) -> ints =
  let w0 = wr(s, 0, 125) in
  let w1 = wr(w0, 1, 10) in
  let res = validate_buf(w1, 2) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 39, ok);

fn test_40(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 98) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 100) in
  let w17 = wr(w16, 17, 0) in
  let w18 = wr(w17, 18, 98) in
  let w19 = wr(w18, 19, 121) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 10) in
  let res = validate_buf(w23, 24) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 40, ok);

fn test_41(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 98) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 100) in
  let w17 = wr(w16, 17, 127) in
  let w18 = wr(w17, 18, 100) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 10) in
  let res = validate_buf(w22, 23) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 41, ok);

fn test_42(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 115) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 61) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 34) in
  let w14 = wr(w13, 14, 98) in
  let w15 = wr(w14, 15, 97) in
  let w16 = wr(w15, 16, 114) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 13) in
  let w19 = wr(w18, 19, 99) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 10) in
  let res = validate_buf(w22, 23) in
  let ok = rd(res, 1036) == 0 ? 1 : 0 in
  record_test(res, 42, ok);

fn test_43(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 118) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 114) in
  let w6 = wr(w5, 6, 95) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 115) in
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
  let res = validate_buf(w22, 23) in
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
  let h7 = wr(h6, 7943, 1447775568) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
