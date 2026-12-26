// Standalone pure-GS zero-libc Infracost cloud cost estimation config HCL validator
// Subsystem: selfhost-pure-gs/integrations/infracost-hcl-hdr-pure-gs/

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn match_item(s:ints, ks:int, kl:int) -> int =
  let c0 = rd(s, ks) in
  let c1 = kl > 1 ? rd(s, ks + 1) : 0 in
  let c2 = kl > 2 ? rd(s, ks + 2) : 0 in
  let c3 = kl > 3 ? rd(s, ks + 3) : 0 in
  let c4 = kl > 4 ? rd(s, ks + 4) : 0 in
  let c5 = kl > 5 ? rd(s, ks + 5) : 0 in
  let c6 = kl > 6 ? rd(s, ks + 6) : 0 in
  let c7 = kl > 7 ? rd(s, ks + 7) : 0 in
  let c8 = kl > 8 ? rd(s, ks + 8) : 0 in
  let c9 = kl > 9 ? rd(s, ks + 9) : 0 in
  let c10 = kl > 10 ? rd(s, ks + 10) : 0 in
  let c11 = kl > 11 ? rd(s, ks + 11) : 0 in
  let c12 = kl > 12 ? rd(s, ks + 12) : 0 in
  let c13 = kl > 13 ? rd(s, ks + 13) : 0 in
  let c14 = kl > 14 ? rd(s, ks + 14) : 0 in
  let c15 = kl > 15 ? rd(s, ks + 15) : 0 in
  let c16 = kl > 16 ? rd(s, ks + 16) : 0 in
  let c17 = kl > 17 ? rd(s, ks + 17) : 0 in
  let c18 = kl > 18 ? rd(s, ks + 18) : 0 in
  let c19 = kl > 19 ? rd(s, ks + 19) : 0 in
  (kl == 10 && c0 == 117 && c1 == 115 && c2 == 97 && c3 == 103 && c4 == 101 && c5 == 95 && c6 == 102 && c7 == 105 && c8 == 108 && c9 == 101) ? 0 :
  (kl == 14 && c0 == 116 && c1 == 101 && c2 == 114 && c3 == 114 && c4 == 97 && c5 == 102 && c6 == 111 && c7 == 114 && c8 == 109 && c9 == 95 && c10 == 118 && c11 == 97 && c12 == 114 && c13 == 115) ? 1 :
  (kl == 19 && c0 == 116 && c1 == 101 && c2 == 114 && c3 == 114 && c4 == 97 && c5 == 102 && c6 == 111 && c7 == 114 && c8 == 109 && c9 == 95 && c10 == 118 && c11 == 97 && c12 == 114 && c13 == 95 && c14 == 102 && c15 == 105 && c16 == 108 && c17 == 101 && c18 == 115) ? 2 :
  (kl == 13 && c0 == 101 && c1 == 120 && c2 == 99 && c3 == 108 && c4 == 117 && c5 == 100 && c6 == 101 && c7 == 95 && c8 == 112 && c9 == 97 && c10 == 116 && c11 == 104 && c12 == 115) ? 3 :
  (kl == 17 && c0 == 105 && c1 == 110 && c2 == 99 && c3 == 108 && c4 == 117 && c5 == 100 && c6 == 101 && c7 == 95 && c8 == 97 && c9 == 108 && c10 == 108 && c11 == 95 && c12 == 112 && c13 == 97 && c14 == 116 && c15 == 104 && c16 == 115) ? 4 :
  (kl == 8 && c0 == 112 && c1 == 114 && c2 == 111 && c3 == 106 && c4 == 101 && c5 == 99 && c6 == 116 && c7 == 115) ? 5 :
  (kl == 7 && c0 == 118 && c1 == 101 && c2 == 114 && c3 == 115 && c4 == 105 && c5 == 111 && c6 == 110) ? 6 :
  (kl == 8 && c0 == 99 && c1 == 117 && c2 == 114 && c3 == 114 && c4 == 101 && c5 == 110 && c6 == 99 && c7 == 121) ? 7 :
  (kl == 19 && c0 == 116 && c1 == 101 && c2 == 114 && c3 == 114 && c4 == 97 && c5 == 102 && c6 == 111 && c7 == 114 && c8 == 109 && c9 == 95 && c10 == 119 && c11 == 111 && c12 == 114 && c13 == 107 && c14 == 115 && c15 == 112 && c16 == 97 && c17 == 99 && c18 == 101) ? 8 :
  (kl == 4 && c0 == 112 && c1 == 97 && c2 == 116 && c3 == 104) ? 9 :
  (kl == 4 && c0 == 110 && c1 == 97 && c2 == 109 && c3 == 101) ? 10 :
  (kl == 15 && c0 == 115 && c1 == 107 && c2 == 105 && c3 == 112 && c4 == 95 && c5 == 97 && c6 == 117 && c7 == 116 && c8 == 111 && c9 == 100 && c10 == 101 && c11 == 116 && c12 == 101 && c13 == 99 && c14 == 116) ? 11 :
  (kl == 20 && c0 == 105 && c1 == 110 && c2 == 99 && c3 == 108 && c4 == 117 && c5 == 100 && c6 == 101 && c7 == 95 && c8 == 115 && c9 == 117 && c10 == 98 && c11 == 95 && c12 == 112 && c13 == 114 && c14 == 111 && c15 == 106 && c16 == 101 && c17 == 99 && c18 == 116 && c19 == 115) ? 12 :
  -1;

fn item_kind(iid:int) -> int =
  iid == 0 ? 1 :
  iid == 1 ? 1 :
  iid == 2 ? 1 :
  iid == 3 ? 1 :
  iid == 4 ? 1 :
  iid == 5 ? 5 :
  iid == 6 ? 3 :
  iid == 7 ? 3 :
  iid == 8 ? 3 :
  iid == 9 ? 3 :
  iid == 10 ? 3 :
  iid == 11 ? 3 :
  iid == 12 ? 3 :
  0;

fn item_slot(iid:int) -> int =
  iid == 0 ? 0 :
  iid == 1 ? 1 :
  iid == 2 ? 2 :
  iid == 3 ? 3 :
  iid == 4 ? 4 :
  iid == 5 ? -1 :
  iid == 6 ? 5 :
  iid == 7 ? 6 :
  iid == 8 ? 7 :
  iid == 9 ? 8 :
  iid == 10 ? 9 :
  iid == 11 ? 10 :
  iid == 12 ? 11 :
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
  b == 34 ? start_str(s, 5) :
  b == 35 ? start_comment(s, 5) :
  b == 47 ? start_slash(s, 5) : s;

fn step_s6(s:ints, b:int) -> ints =
  let ret = rd(s, 1034) in
  b == 10 ? wr(s, 1024, ret) : s;

fn step_s7(s:ints, b:int) -> ints =
  let ret = rd(s, 1033) in
  b == 92 ? wr(s, 1024, 8) :
  b == 34 ? wr(s, 1024, ret) :
  b == 10 ? set_err(s, 42) : s;

fn step_s8(s:ints, b:int) -> ints =
  b == 10 ? set_err(s, 43) : wr(s, 1024, 7);

fn step_s9(s:ints, b:int) -> ints =
  b == 47 ? wr(s, 1024, 6) : set_err(s, 50);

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
  step_s9(s, b);

fn step_cr_check(s:ints, b:int, i:int, pcr:int) -> ints =
  let fcr = b == 13 ? 1 : 0 in
  let s1 = wr(s, 1031, fcr) in
  (pcr == 1 && b != 10) ? set_err(s1, 91) :
  b == 13 ? s1 :
  step_dispatch(s1, b, i);

fn step_byte(s:ints, i:int, ctx:int) -> ints =
  let err = rd(s, 1025) in
  let b = rd(s, i) in
  let pcr = rd(s, 1031) in
  err != 0 ? s :
  is_ctrl(b) == 1 ? set_err(s, 90) :
  step_cr_check(s, b, i, pcr);

fn init_state(s:ints) -> ints =
  let s1 = wr(s, 1024, 0) in
  let s2 = wr(s1, 1025, 0) in
  let s3 = wr(s2, 1026, 0) in
  let s4 = wr(s3, 1028, 0) in
  let s5 = wr(s4, 1029, 0) in
  let s6 = wr(s5, 1030, 0) in
  let s7 = wr(s6, 1031, 0) in
  let s8 = wr(s7, 1032, 0) in
  let s9 = wr(s8, 1033, 0) in
  let s10 = wr(s9, 1034, 0) in
  let s11 = wr(s10, 1035, 15) in
  let z0 = wr(s11, 1040, 0) in
  let z1 = wr(z0, 1041, 0) in
  let z2 = wr(z1, 1042, 0) in
  let z3 = wr(z2, 1043, 0) in
  let z4 = wr(z3, 1044, 0) in
  let z5 = wr(z4, 1045, 0) in
  let z6 = wr(z5, 1046, 0) in
  let z7 = wr(z6, 1047, 0) in
  let z8 = wr(z7, 1048, 0) in
  let z9 = wr(z8, 1049, 0) in
  let z10 = wr(z9, 1050, 0) in
  let z11 = wr(z10, 1051, 0) in
  wr(z11, 1055, 0);

fn eof_check(s:ints) -> int =
  let err = rd(s, 1025) in
  let st = rd(s, 1024) in
  let d = rd(s, 1026) in
  let pcr = rd(s, 1031) in
  let ret = rd(s, 1034) in
  err != 0 ? err :
  pcr != 0 ? 92 :
  d != 0 ? 93 :
  (st == 0 || st == 4) ? 0 :
  (st == 6 && ret == 0) ? 0 :
  94;

fn validate_buf(s:ints, n:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(step_byte, n, s0, 0) in
  let ec = eof_check(s1) in
  wr(s1, 1025, ec);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let p = rd(s, 7937) in
  let s1 = wr(s, 7944 + tid, ok) in
  wr(s1, 7937, p + ok);

fn test_0(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 103) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 102) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 125) in
  let res = validate_buf(w12, 13) in
  let ec = rd(res, 1025) in
  record_test(res, 0, ec == 0 ? 1 : 0);

fn test_1(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 103) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 102) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 10) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 112) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 116) in
  let w18 = wr(w17, 18, 104) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 61) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 110) in
  let w25 = wr(w24, 25, 102) in
  let w26 = wr(w25, 26, 114) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 99) in
  let w29 = wr(w28, 29, 111) in
  let w30 = wr(w29, 30, 115) in
  let w31 = wr(w30, 31, 116) in
  let w32 = wr(w31, 32, 45) in
  let w33 = wr(w32, 33, 117) in
  let w34 = wr(w33, 34, 115) in
  let w35 = wr(w34, 35, 97) in
  let w36 = wr(w35, 36, 103) in
  let w37 = wr(w36, 37, 101) in
  let w38 = wr(w37, 38, 46) in
  let w39 = wr(w38, 39, 121) in
  let w40 = wr(w39, 40, 109) in
  let w41 = wr(w40, 41, 108) in
  let w42 = wr(w41, 42, 34) in
  let w43 = wr(w42, 43, 10) in
  let w44 = wr(w43, 44, 125) in
  let w45 = wr(w44, 45, 10) in
  let res = validate_buf(w45, 46) in
  let ec = rd(res, 1025) in
  record_test(res, 1, ec == 0 ? 1 : 0);

fn test_2(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 102) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 118) in
  let w11 = wr(w10, 11, 97) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 123) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 110) in
  let w21 = wr(w20, 21, 118) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 112) in
  let w27 = wr(w26, 27, 114) in
  let w28 = wr(w27, 28, 111) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 10) in
  let w32 = wr(w31, 32, 125) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ec = rd(res, 1025) in
  record_test(res, 2, ec == 0 ? 1 : 0);

fn test_3(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 102) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 118) in
  let w11 = wr(w10, 11, 97) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 95) in
  let w14 = wr(w13, 14, 102) in
  let w15 = wr(w14, 15, 105) in
  let w16 = wr(w15, 16, 108) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 123) in
  let w21 = wr(w20, 21, 10) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 32) in
  let w24 = wr(w23, 24, 102) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 108) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 115) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 91) in
  let w33 = wr(w32, 33, 34) in
  let w34 = wr(w33, 34, 112) in
  let w35 = wr(w34, 35, 114) in
  let w36 = wr(w35, 36, 111) in
  let w37 = wr(w36, 37, 100) in
  let w38 = wr(w37, 38, 46) in
  let w39 = wr(w38, 39, 116) in
  let w40 = wr(w39, 40, 102) in
  let w41 = wr(w40, 41, 118) in
  let w42 = wr(w41, 42, 97) in
  let w43 = wr(w42, 43, 114) in
  let w44 = wr(w43, 44, 115) in
  let w45 = wr(w44, 45, 34) in
  let w46 = wr(w45, 46, 93) in
  let w47 = wr(w46, 47, 10) in
  let w48 = wr(w47, 48, 125) in
  let w49 = wr(w48, 49, 10) in
  let res = validate_buf(w49, 50) in
  let ec = rd(res, 1025) in
  record_test(res, 3, ec == 0 ? 1 : 0);

fn test_4(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 120) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 104) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 108) in
  let w19 = wr(w18, 19, 105) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 116) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 61) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 91) in
  let w26 = wr(w25, 26, 34) in
  let w27 = wr(w26, 27, 109) in
  let w28 = wr(w27, 28, 111) in
  let w29 = wr(w28, 29, 100) in
  let w30 = wr(w29, 30, 117) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 101) in
  let w33 = wr(w32, 33, 115) in
  let w34 = wr(w33, 34, 34) in
  let w35 = wr(w34, 35, 93) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 125) in
  let w38 = wr(w37, 38, 10) in
  let res = validate_buf(w38, 39) in
  let ec = rd(res, 1025) in
  record_test(res, 4, ec == 0 ? 1 : 0);

fn test_5(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 112) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 104) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 123) in
  let w19 = wr(w18, 19, 10) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 110) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 98) in
  let w26 = wr(w25, 26, 108) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 100) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 61) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 116) in
  let w33 = wr(w32, 33, 114) in
  let w34 = wr(w33, 34, 117) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 10) in
  let w37 = wr(w36, 37, 125) in
  let w38 = wr(w37, 38, 10) in
  let res = validate_buf(w38, 39) in
  let ec = rd(res, 1025) in
  record_test(res, 5, ec == 0 ? 1 : 0);

fn test_6(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 106) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 123) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 32) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 112) in
  let w14 = wr(w13, 14, 97) in
  let w15 = wr(w14, 15, 116) in
  let w16 = wr(w15, 16, 104) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 61) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 105) in
  let w22 = wr(w21, 22, 110) in
  let w23 = wr(w22, 23, 102) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 97) in
  let w26 = wr(w25, 26, 47) in
  let w27 = wr(w26, 27, 112) in
  let w28 = wr(w27, 28, 114) in
  let w29 = wr(w28, 29, 111) in
  let w30 = wr(w29, 30, 100) in
  let w31 = wr(w30, 31, 34) in
  let w32 = wr(w31, 32, 10) in
  let w33 = wr(w32, 33, 125) in
  let w34 = wr(w33, 34, 10) in
  let res = validate_buf(w34, 35) in
  let ec = rd(res, 1025) in
  record_test(res, 6, ec == 0 ? 1 : 0);

fn test_7(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 106) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 112) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 111) in
  let w13 = wr(w12, 13, 100) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 123) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 110) in
  let w21 = wr(w20, 21, 97) in
  let w22 = wr(w21, 22, 109) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 61) in
  let w26 = wr(w25, 26, 32) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 119) in
  let w30 = wr(w29, 30, 115) in
  let w31 = wr(w30, 31, 45) in
  let w32 = wr(w31, 32, 112) in
  let w33 = wr(w32, 33, 114) in
  let w34 = wr(w33, 34, 111) in
  let w35 = wr(w34, 35, 100) in
  let w36 = wr(w35, 36, 34) in
  let w37 = wr(w36, 37, 10) in
  let w38 = wr(w37, 38, 125) in
  let w39 = wr(w38, 39, 10) in
  let res = validate_buf(w39, 40) in
  let ec = rd(res, 1025) in
  record_test(res, 7, ec == 0 ? 1 : 0);

fn test_8(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 114) in
  let w2 = wr(w1, 2, 111) in
  let w3 = wr(w2, 3, 106) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 99) in
  let w6 = wr(w5, 6, 116) in
  let w7 = wr(w6, 7, 115) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 97) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 32) in
  let w13 = wr(w12, 13, 123) in
  let w14 = wr(w13, 14, 125) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 112) in
  let w17 = wr(w16, 17, 114) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 106) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 99) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 98) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 123) in
  let w30 = wr(w29, 30, 125) in
  let w31 = wr(w30, 31, 10) in
  let res = validate_buf(w31, 32) in
  let ec = rd(res, 1025) in
  record_test(res, 8, ec == 0 ? 1 : 0);

fn test_9(s:ints) -> ints =
  let w0 = wr(s, 0, 118) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 115) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 111) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 61) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 48) in
  let w12 = wr(w11, 12, 46) in
  let w13 = wr(w12, 13, 49) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 10) in
  let res = validate_buf(w15, 16) in
  let ec = rd(res, 1025) in
  record_test(res, 9, ec == 0 ? 1 : 0);

fn test_10(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 117) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 99) in
  let w7 = wr(w6, 7, 121) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 61) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 85) in
  let w13 = wr(w12, 13, 83) in
  let w14 = wr(w13, 14, 68) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let res = validate_buf(w16, 17) in
  let ec = rd(res, 1025) in
  record_test(res, 10, ec == 0 ? 1 : 0);

fn test_11(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 102) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 119) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 107) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 112) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 99) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 61) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 112) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 111) in
  let w26 = wr(w25, 26, 100) in
  let w27 = wr(w26, 27, 34) in
  let w28 = wr(w27, 28, 10) in
  let res = validate_buf(w28, 29) in
  let ec = rd(res, 1025) in
  record_test(res, 11, ec == 0 ? 1 : 0);

fn test_12(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 104) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 116) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 114) in
  let w11 = wr(w10, 11, 114) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 102) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 114) in
  let w16 = wr(w15, 16, 109) in
  let w17 = wr(w16, 17, 47) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 119) in
  let w20 = wr(w19, 20, 115) in
  let w21 = wr(w20, 21, 34) in
  let w22 = wr(w21, 22, 10) in
  let res = validate_buf(w22, 23) in
  let ec = rd(res, 1025) in
  record_test(res, 12, ec == 0 ? 1 : 0);

fn test_13(s:ints) -> ints =
  let w0 = wr(s, 0, 110) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 109) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 98) in
  let w9 = wr(w8, 9, 105) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 108) in
  let w12 = wr(w11, 12, 105) in
  let w13 = wr(w12, 13, 110) in
  let w14 = wr(w13, 14, 103) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let res = validate_buf(w16, 17) in
  let ec = rd(res, 1025) in
  record_test(res, 13, ec == 0 ? 1 : 0);

fn test_14(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 107) in
  let w2 = wr(w1, 2, 105) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 95) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 117) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 111) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 99) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 117) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 10) in
  let res = validate_buf(w22, 23) in
  let ec = rd(res, 1025) in
  record_test(res, 14, ec == 0 ? 1 : 0);

fn test_15(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 115) in
  let w9 = wr(w8, 9, 117) in
  let w10 = wr(w9, 10, 98) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 112) in
  let w13 = wr(w12, 13, 114) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 106) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 99) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 102) in
  let w24 = wr(w23, 24, 97) in
  let w25 = wr(w24, 25, 108) in
  let w26 = wr(w25, 26, 115) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 10) in
  let res = validate_buf(w28, 29) in
  let ec = rd(res, 1025) in
  record_test(res, 15, ec == 0 ? 1 : 0);

fn test_16(s:ints) -> ints =
  let w0 = wr(s, 0, 118) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 115) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 111) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 61) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 48) in
  let w12 = wr(w11, 12, 46) in
  let w13 = wr(w12, 13, 49) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 10) in
  let w16 = wr(w15, 16, 112) in
  let w17 = wr(w16, 17, 114) in
  let w18 = wr(w17, 18, 111) in
  let w19 = wr(w18, 19, 106) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 99) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 34) in
  let w26 = wr(w25, 26, 119) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 98) in
  let w29 = wr(w28, 29, 34) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 123) in
  let w32 = wr(w31, 32, 10) in
  let w33 = wr(w32, 33, 32) in
  let w34 = wr(w33, 34, 32) in
  let w35 = wr(w34, 35, 112) in
  let w36 = wr(w35, 36, 97) in
  let w37 = wr(w36, 37, 116) in
  let w38 = wr(w37, 38, 104) in
  let w39 = wr(w38, 39, 32) in
  let w40 = wr(w39, 40, 61) in
  let w41 = wr(w40, 41, 32) in
  let w42 = wr(w41, 42, 34) in
  let w43 = wr(w42, 43, 119) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 98) in
  let w46 = wr(w45, 46, 34) in
  let w47 = wr(w46, 47, 10) in
  let w48 = wr(w47, 48, 125) in
  let w49 = wr(w48, 49, 10) in
  let res = validate_buf(w49, 50) in
  let ec = rd(res, 1025) in
  record_test(res, 16, ec == 0 ? 1 : 0);

fn test_17(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 102) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 118) in
  let w11 = wr(w10, 11, 97) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 123) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 101) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 116) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 100) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 123) in
  let w27 = wr(w26, 27, 10) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 32) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 32) in
  let w32 = wr(w31, 32, 100) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 112) in
  let w35 = wr(w34, 35, 116) in
  let w36 = wr(w35, 36, 104) in
  let w37 = wr(w36, 37, 32) in
  let w38 = wr(w37, 38, 61) in
  let w39 = wr(w38, 39, 32) in
  let w40 = wr(w39, 40, 50) in
  let w41 = wr(w40, 41, 10) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 32) in
  let w44 = wr(w43, 44, 125) in
  let w45 = wr(w44, 45, 10) in
  let w46 = wr(w45, 46, 125) in
  let w47 = wr(w46, 47, 10) in
  let res = validate_buf(w47, 48) in
  let ec = rd(res, 1025) in
  record_test(res, 17, ec == 0 ? 1 : 0);

fn test_18(s:ints) -> ints =
  let w0 = wr(s, 0, 35) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 108) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 105) in
  let w7 = wr(w6, 7, 110) in
  let w8 = wr(w7, 8, 103) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 99) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 109) in
  let w13 = wr(w12, 13, 109) in
  let w14 = wr(w13, 14, 101) in
  let w15 = wr(w14, 15, 110) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 117) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 97) in
  let w21 = wr(w20, 21, 103) in
  let w22 = wr(w21, 22, 101) in
  let w23 = wr(w22, 23, 95) in
  let w24 = wr(w23, 24, 102) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 108) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 123) in
  let w30 = wr(w29, 30, 125) in
  let w31 = wr(w30, 31, 10) in
  let res = validate_buf(w31, 32) in
  let ec = rd(res, 1025) in
  record_test(res, 18, ec == 0 ? 1 : 0);

fn test_19(s:ints) -> ints =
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
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 120) in
  let w19 = wr(w18, 19, 99) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 117) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 95) in
  let w25 = wr(w24, 25, 112) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 104) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 123) in
  let w32 = wr(w31, 32, 125) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ec = rd(res, 1025) in
  record_test(res, 19, ec == 0 ? 1 : 0);

fn test_20(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 103) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 102) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 125) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 35) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 116) in
  let w17 = wr(w16, 17, 114) in
  let w18 = wr(w17, 18, 97) in
  let w19 = wr(w18, 19, 105) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 105) in
  let w22 = wr(w21, 22, 110) in
  let w23 = wr(w22, 23, 103) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 99) in
  let w26 = wr(w25, 26, 111) in
  let w27 = wr(w26, 27, 109) in
  let w28 = wr(w27, 28, 109) in
  let w29 = wr(w28, 29, 101) in
  let w30 = wr(w29, 30, 110) in
  let w31 = wr(w30, 31, 116) in
  let w32 = wr(w31, 32, 10) in
  let res = validate_buf(w32, 33) in
  let ec = rd(res, 1025) in
  record_test(res, 20, ec == 0 ? 1 : 0);

fn test_21(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 120) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 104) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 125) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 47) in
  let w18 = wr(w17, 18, 47) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 97) in
  let w23 = wr(w22, 23, 105) in
  let w24 = wr(w23, 24, 108) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 110) in
  let w27 = wr(w26, 27, 103) in
  let w28 = wr(w27, 28, 32) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 97) in
  let w32 = wr(w31, 32, 115) in
  let w33 = wr(w32, 33, 104) in
  let w34 = wr(w33, 34, 10) in
  let res = validate_buf(w34, 35) in
  let ec = rd(res, 1025) in
  record_test(res, 21, ec == 0 ? 1 : 0);

fn test_22(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 103) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 102) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 13) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 112) in
  let w17 = wr(w16, 17, 97) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 104) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 34) in
  let w24 = wr(w23, 24, 117) in
  let w25 = wr(w24, 25, 46) in
  let w26 = wr(w25, 26, 121) in
  let w27 = wr(w26, 27, 109) in
  let w28 = wr(w27, 28, 108) in
  let w29 = wr(w28, 29, 34) in
  let w30 = wr(w29, 30, 13) in
  let w31 = wr(w30, 31, 10) in
  let w32 = wr(w31, 32, 125) in
  let w33 = wr(w32, 33, 13) in
  let w34 = wr(w33, 34, 10) in
  let res = validate_buf(w34, 35) in
  let ec = rd(res, 1025) in
  record_test(res, 22, ec == 0 ? 1 : 0);

fn test_23(s:ints) -> ints =
  let w0 = wr(s, 0, 110) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 109) in
  let w3 = wr(w2, 3, 101) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 92) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 98) in
  let w12 = wr(w11, 12, 34) in
  let w13 = wr(w12, 13, 10) in
  let res = validate_buf(w13, 14) in
  let ec = rd(res, 1025) in
  record_test(res, 23, ec == 0 ? 1 : 0);

fn test_24(s:ints) -> ints =
  let res = validate_buf(s, 0) in
  let ec = rd(res, 1025) in
  record_test(res, 24, ec == 0 ? 1 : 0);

fn test_25(s:ints) -> ints =
  let w0 = wr(s, 0, 32) in
  let w1 = wr(w0, 1, 32) in
  let w2 = wr(w1, 2, 32) in
  let w3 = wr(w2, 3, 9) in
  let w4 = wr(w3, 4, 10) in
  let w5 = wr(w4, 5, 32) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 35) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 111) in
  let w10 = wr(w9, 10, 110) in
  let w11 = wr(w10, 11, 108) in
  let w12 = wr(w11, 12, 121) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 99) in
  let w15 = wr(w14, 15, 111) in
  let w16 = wr(w15, 16, 109) in
  let w17 = wr(w16, 17, 109) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 110) in
  let w20 = wr(w19, 20, 116) in
  let w21 = wr(w20, 21, 115) in
  let w22 = wr(w21, 22, 10) in
  let res = validate_buf(w22, 23) in
  let ec = rd(res, 1025) in
  record_test(res, 25, ec == 0 ? 1 : 0);

fn test_26(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 107) in
  let w3 = wr(w2, 3, 110) in
  let w4 = wr(w3, 4, 111) in
  let w5 = wr(w4, 5, 119) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 123) in
  let w9 = wr(w8, 9, 125) in
  let w10 = wr(w9, 10, 10) in
  let res = validate_buf(w10, 11) in
  let ec = rd(res, 1025) in
  record_test(res, 26, ec != 0 ? 1 : 0);

fn test_27(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 103) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 102) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 125) in
  let w13 = wr(w12, 13, 10) in
  let w14 = wr(w13, 14, 117) in
  let w15 = wr(w14, 15, 115) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 103) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 95) in
  let w20 = wr(w19, 20, 102) in
  let w21 = wr(w20, 21, 105) in
  let w22 = wr(w21, 22, 108) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 32) in
  let w25 = wr(w24, 25, 123) in
  let w26 = wr(w25, 26, 125) in
  let w27 = wr(w26, 27, 10) in
  let res = validate_buf(w27, 28) in
  let ec = rd(res, 1025) in
  record_test(res, 27, ec != 0 ? 1 : 0);

fn test_28(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 102) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 118) in
  let w11 = wr(w10, 11, 97) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 115) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 123) in
  let w16 = wr(w15, 16, 125) in
  let w17 = wr(w16, 17, 10) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 101) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 114) in
  let w22 = wr(w21, 22, 97) in
  let w23 = wr(w22, 23, 102) in
  let w24 = wr(w23, 24, 111) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 109) in
  let w27 = wr(w26, 27, 95) in
  let w28 = wr(w27, 28, 118) in
  let w29 = wr(w28, 29, 97) in
  let w30 = wr(w29, 30, 114) in
  let w31 = wr(w30, 31, 115) in
  let w32 = wr(w31, 32, 32) in
  let w33 = wr(w32, 33, 123) in
  let w34 = wr(w33, 34, 125) in
  let w35 = wr(w34, 35, 10) in
  let res = validate_buf(w35, 36) in
  let ec = rd(res, 1025) in
  record_test(res, 28, ec != 0 ? 1 : 0);

fn test_29(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 102) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 118) in
  let w11 = wr(w10, 11, 97) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 95) in
  let w14 = wr(w13, 14, 102) in
  let w15 = wr(w14, 15, 105) in
  let w16 = wr(w15, 16, 108) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 115) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 123) in
  let w21 = wr(w20, 21, 125) in
  let w22 = wr(w21, 22, 10) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 101) in
  let w25 = wr(w24, 25, 114) in
  let w26 = wr(w25, 26, 114) in
  let w27 = wr(w26, 27, 97) in
  let w28 = wr(w27, 28, 102) in
  let w29 = wr(w28, 29, 111) in
  let w30 = wr(w29, 30, 114) in
  let w31 = wr(w30, 31, 109) in
  let w32 = wr(w31, 32, 95) in
  let w33 = wr(w32, 33, 118) in
  let w34 = wr(w33, 34, 97) in
  let w35 = wr(w34, 35, 114) in
  let w36 = wr(w35, 36, 95) in
  let w37 = wr(w36, 37, 102) in
  let w38 = wr(w37, 38, 105) in
  let w39 = wr(w38, 39, 108) in
  let w40 = wr(w39, 40, 101) in
  let w41 = wr(w40, 41, 115) in
  let w42 = wr(w41, 42, 32) in
  let w43 = wr(w42, 43, 123) in
  let w44 = wr(w43, 44, 125) in
  let w45 = wr(w44, 45, 10) in
  let res = validate_buf(w45, 46) in
  let ec = rd(res, 1025) in
  record_test(res, 29, ec != 0 ? 1 : 0);

fn test_30(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 120) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 104) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 123) in
  let w15 = wr(w14, 15, 125) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 101) in
  let w18 = wr(w17, 18, 120) in
  let w19 = wr(w18, 19, 99) in
  let w20 = wr(w19, 20, 108) in
  let w21 = wr(w20, 21, 117) in
  let w22 = wr(w21, 22, 100) in
  let w23 = wr(w22, 23, 101) in
  let w24 = wr(w23, 24, 95) in
  let w25 = wr(w24, 25, 112) in
  let w26 = wr(w25, 26, 97) in
  let w27 = wr(w26, 27, 116) in
  let w28 = wr(w27, 28, 104) in
  let w29 = wr(w28, 29, 115) in
  let w30 = wr(w29, 30, 32) in
  let w31 = wr(w30, 31, 123) in
  let w32 = wr(w31, 32, 125) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ec = rd(res, 1025) in
  record_test(res, 30, ec != 0 ? 1 : 0);

fn test_31(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 108) in
  let w10 = wr(w9, 10, 108) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 112) in
  let w13 = wr(w12, 13, 97) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 104) in
  let w16 = wr(w15, 16, 115) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 123) in
  let w19 = wr(w18, 19, 125) in
  let w20 = wr(w19, 20, 10) in
  let w21 = wr(w20, 21, 105) in
  let w22 = wr(w21, 22, 110) in
  let w23 = wr(w22, 23, 99) in
  let w24 = wr(w23, 24, 108) in
  let w25 = wr(w24, 25, 117) in
  let w26 = wr(w25, 26, 100) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 95) in
  let w29 = wr(w28, 29, 97) in
  let w30 = wr(w29, 30, 108) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 95) in
  let w33 = wr(w32, 33, 112) in
  let w34 = wr(w33, 34, 97) in
  let w35 = wr(w34, 35, 116) in
  let w36 = wr(w35, 36, 104) in
  let w37 = wr(w36, 37, 115) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 123) in
  let w40 = wr(w39, 40, 125) in
  let w41 = wr(w40, 41, 10) in
  let res = validate_buf(w41, 42) in
  let ec = rd(res, 1025) in
  record_test(res, 31, ec != 0 ? 1 : 0);

fn test_32(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 103) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 102) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 108) in
  let w13 = wr(w12, 13, 98) in
  let w14 = wr(w13, 14, 108) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 32) in
  let w17 = wr(w16, 17, 123) in
  let w18 = wr(w17, 18, 125) in
  let w19 = wr(w18, 19, 10) in
  let res = validate_buf(w19, 20) in
  let ec = rd(res, 1025) in
  record_test(res, 32, ec != 0 ? 1 : 0);

fn test_33(s:ints) -> ints =
  let w0 = wr(s, 0, 101) in
  let w1 = wr(w0, 1, 120) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 112) in
  let w9 = wr(w8, 9, 97) in
  let w10 = wr(w9, 10, 116) in
  let w11 = wr(w10, 11, 104) in
  let w12 = wr(w11, 12, 115) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 108) in
  let w16 = wr(w15, 16, 98) in
  let w17 = wr(w16, 17, 108) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 123) in
  let w21 = wr(w20, 21, 125) in
  let w22 = wr(w21, 22, 10) in
  let res = validate_buf(w22, 23) in
  let ec = rd(res, 1025) in
  record_test(res, 33, ec != 0 ? 1 : 0);

fn test_34(s:ints) -> ints =
  let w0 = wr(s, 0, 118) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 115) in
  let w4 = wr(w3, 4, 105) in
  let w5 = wr(w4, 5, 111) in
  let w6 = wr(w5, 6, 110) in
  let w7 = wr(w6, 7, 32) in
  let w8 = wr(w7, 8, 61) in
  let w9 = wr(w8, 9, 32) in
  let w10 = wr(w9, 10, 34) in
  let w11 = wr(w10, 11, 48) in
  let w12 = wr(w11, 12, 46) in
  let w13 = wr(w12, 13, 49) in
  let w14 = wr(w13, 14, 34) in
  let w15 = wr(w14, 15, 10) in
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
  let w27 = wr(w26, 27, 48) in
  let w28 = wr(w27, 28, 46) in
  let w29 = wr(w28, 29, 50) in
  let w30 = wr(w29, 30, 34) in
  let w31 = wr(w30, 31, 10) in
  let res = validate_buf(w31, 32) in
  let ec = rd(res, 1025) in
  record_test(res, 34, ec != 0 ? 1 : 0);

fn test_35(s:ints) -> ints =
  let w0 = wr(s, 0, 99) in
  let w1 = wr(w0, 1, 117) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 110) in
  let w6 = wr(w5, 6, 99) in
  let w7 = wr(w6, 7, 121) in
  let w8 = wr(w7, 8, 32) in
  let w9 = wr(w8, 9, 61) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 34) in
  let w12 = wr(w11, 12, 85) in
  let w13 = wr(w12, 13, 83) in
  let w14 = wr(w13, 14, 68) in
  let w15 = wr(w14, 15, 34) in
  let w16 = wr(w15, 16, 10) in
  let w17 = wr(w16, 17, 99) in
  let w18 = wr(w17, 18, 117) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 114) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 110) in
  let w23 = wr(w22, 23, 99) in
  let w24 = wr(w23, 24, 121) in
  let w25 = wr(w24, 25, 32) in
  let w26 = wr(w25, 26, 61) in
  let w27 = wr(w26, 27, 32) in
  let w28 = wr(w27, 28, 34) in
  let w29 = wr(w28, 29, 69) in
  let w30 = wr(w29, 30, 85) in
  let w31 = wr(w30, 31, 82) in
  let w32 = wr(w31, 32, 34) in
  let w33 = wr(w32, 33, 10) in
  let res = validate_buf(w33, 34) in
  let ec = rd(res, 1025) in
  record_test(res, 35, ec != 0 ? 1 : 0);

fn test_36(s:ints) -> ints =
  let w0 = wr(s, 0, 116) in
  let w1 = wr(w0, 1, 101) in
  let w2 = wr(w1, 2, 114) in
  let w3 = wr(w2, 3, 114) in
  let w4 = wr(w3, 4, 97) in
  let w5 = wr(w4, 5, 102) in
  let w6 = wr(w5, 6, 111) in
  let w7 = wr(w6, 7, 114) in
  let w8 = wr(w7, 8, 109) in
  let w9 = wr(w8, 9, 95) in
  let w10 = wr(w9, 10, 119) in
  let w11 = wr(w10, 11, 111) in
  let w12 = wr(w11, 12, 114) in
  let w13 = wr(w12, 13, 107) in
  let w14 = wr(w13, 14, 115) in
  let w15 = wr(w14, 15, 112) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 99) in
  let w18 = wr(w17, 18, 101) in
  let w19 = wr(w18, 19, 32) in
  let w20 = wr(w19, 20, 61) in
  let w21 = wr(w20, 21, 32) in
  let w22 = wr(w21, 22, 34) in
  let w23 = wr(w22, 23, 97) in
  let w24 = wr(w23, 24, 34) in
  let w25 = wr(w24, 25, 10) in
  let w26 = wr(w25, 26, 116) in
  let w27 = wr(w26, 27, 101) in
  let w28 = wr(w27, 28, 114) in
  let w29 = wr(w28, 29, 114) in
  let w30 = wr(w29, 30, 97) in
  let w31 = wr(w30, 31, 102) in
  let w32 = wr(w31, 32, 111) in
  let w33 = wr(w32, 33, 114) in
  let w34 = wr(w33, 34, 109) in
  let w35 = wr(w34, 35, 95) in
  let w36 = wr(w35, 36, 119) in
  let w37 = wr(w36, 37, 111) in
  let w38 = wr(w37, 38, 114) in
  let w39 = wr(w38, 39, 107) in
  let w40 = wr(w39, 40, 115) in
  let w41 = wr(w40, 41, 112) in
  let w42 = wr(w41, 42, 97) in
  let w43 = wr(w42, 43, 99) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 32) in
  let w46 = wr(w45, 46, 61) in
  let w47 = wr(w46, 47, 32) in
  let w48 = wr(w47, 48, 34) in
  let w49 = wr(w48, 49, 98) in
  let w50 = wr(w49, 50, 34) in
  let w51 = wr(w50, 51, 10) in
  let res = validate_buf(w51, 52) in
  let ec = rd(res, 1025) in
  record_test(res, 36, ec != 0 ? 1 : 0);

fn test_37(s:ints) -> ints =
  let w0 = wr(s, 0, 112) in
  let w1 = wr(w0, 1, 97) in
  let w2 = wr(w1, 2, 116) in
  let w3 = wr(w2, 3, 104) in
  let w4 = wr(w3, 4, 32) in
  let w5 = wr(w4, 5, 61) in
  let w6 = wr(w5, 6, 32) in
  let w7 = wr(w6, 7, 34) in
  let w8 = wr(w7, 8, 97) in
  let w9 = wr(w8, 9, 34) in
  let w10 = wr(w9, 10, 10) in
  let w11 = wr(w10, 11, 112) in
  let w12 = wr(w11, 12, 97) in
  let w13 = wr(w12, 13, 116) in
  let w14 = wr(w13, 14, 104) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 34) in
  let w19 = wr(w18, 19, 98) in
  let w20 = wr(w19, 20, 34) in
  let w21 = wr(w20, 21, 10) in
  let res = validate_buf(w21, 22) in
  let ec = rd(res, 1025) in
  record_test(res, 37, ec != 0 ? 1 : 0);

fn test_38(s:ints) -> ints =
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
  let ec = rd(res, 1025) in
  record_test(res, 38, ec != 0 ? 1 : 0);

fn test_39(s:ints) -> ints =
  let w0 = wr(s, 0, 115) in
  let w1 = wr(w0, 1, 107) in
  let w2 = wr(w1, 2, 105) in
  let w3 = wr(w2, 3, 112) in
  let w4 = wr(w3, 4, 95) in
  let w5 = wr(w4, 5, 97) in
  let w6 = wr(w5, 6, 117) in
  let w7 = wr(w6, 7, 116) in
  let w8 = wr(w7, 8, 111) in
  let w9 = wr(w8, 9, 100) in
  let w10 = wr(w9, 10, 101) in
  let w11 = wr(w10, 11, 116) in
  let w12 = wr(w11, 12, 101) in
  let w13 = wr(w12, 13, 99) in
  let w14 = wr(w13, 14, 116) in
  let w15 = wr(w14, 15, 32) in
  let w16 = wr(w15, 16, 61) in
  let w17 = wr(w16, 17, 32) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 114) in
  let w20 = wr(w19, 20, 117) in
  let w21 = wr(w20, 21, 101) in
  let w22 = wr(w21, 22, 10) in
  let w23 = wr(w22, 23, 115) in
  let w24 = wr(w23, 24, 107) in
  let w25 = wr(w24, 25, 105) in
  let w26 = wr(w25, 26, 112) in
  let w27 = wr(w26, 27, 95) in
  let w28 = wr(w27, 28, 97) in
  let w29 = wr(w28, 29, 117) in
  let w30 = wr(w29, 30, 116) in
  let w31 = wr(w30, 31, 111) in
  let w32 = wr(w31, 32, 100) in
  let w33 = wr(w32, 33, 101) in
  let w34 = wr(w33, 34, 116) in
  let w35 = wr(w34, 35, 101) in
  let w36 = wr(w35, 36, 99) in
  let w37 = wr(w36, 37, 116) in
  let w38 = wr(w37, 38, 32) in
  let w39 = wr(w38, 39, 61) in
  let w40 = wr(w39, 40, 32) in
  let w41 = wr(w40, 41, 102) in
  let w42 = wr(w41, 42, 97) in
  let w43 = wr(w42, 43, 108) in
  let w44 = wr(w43, 44, 115) in
  let w45 = wr(w44, 45, 101) in
  let w46 = wr(w45, 46, 10) in
  let res = validate_buf(w46, 47) in
  let ec = rd(res, 1025) in
  record_test(res, 39, ec != 0 ? 1 : 0);

fn test_40(s:ints) -> ints =
  let w0 = wr(s, 0, 105) in
  let w1 = wr(w0, 1, 110) in
  let w2 = wr(w1, 2, 99) in
  let w3 = wr(w2, 3, 108) in
  let w4 = wr(w3, 4, 117) in
  let w5 = wr(w4, 5, 100) in
  let w6 = wr(w5, 6, 101) in
  let w7 = wr(w6, 7, 95) in
  let w8 = wr(w7, 8, 115) in
  let w9 = wr(w8, 9, 117) in
  let w10 = wr(w9, 10, 98) in
  let w11 = wr(w10, 11, 95) in
  let w12 = wr(w11, 12, 112) in
  let w13 = wr(w12, 13, 114) in
  let w14 = wr(w13, 14, 111) in
  let w15 = wr(w14, 15, 106) in
  let w16 = wr(w15, 16, 101) in
  let w17 = wr(w16, 17, 99) in
  let w18 = wr(w17, 18, 116) in
  let w19 = wr(w18, 19, 115) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 61) in
  let w22 = wr(w21, 22, 32) in
  let w23 = wr(w22, 23, 116) in
  let w24 = wr(w23, 24, 114) in
  let w25 = wr(w24, 25, 117) in
  let w26 = wr(w25, 26, 101) in
  let w27 = wr(w26, 27, 10) in
  let w28 = wr(w27, 28, 105) in
  let w29 = wr(w28, 29, 110) in
  let w30 = wr(w29, 30, 99) in
  let w31 = wr(w30, 31, 108) in
  let w32 = wr(w31, 32, 117) in
  let w33 = wr(w32, 33, 100) in
  let w34 = wr(w33, 34, 101) in
  let w35 = wr(w34, 35, 95) in
  let w36 = wr(w35, 36, 115) in
  let w37 = wr(w36, 37, 117) in
  let w38 = wr(w37, 38, 98) in
  let w39 = wr(w38, 39, 95) in
  let w40 = wr(w39, 40, 112) in
  let w41 = wr(w40, 41, 114) in
  let w42 = wr(w41, 42, 111) in
  let w43 = wr(w42, 43, 106) in
  let w44 = wr(w43, 44, 101) in
  let w45 = wr(w44, 45, 99) in
  let w46 = wr(w45, 46, 116) in
  let w47 = wr(w46, 47, 115) in
  let w48 = wr(w47, 48, 32) in
  let w49 = wr(w48, 49, 61) in
  let w50 = wr(w49, 50, 32) in
  let w51 = wr(w50, 51, 102) in
  let w52 = wr(w51, 52, 97) in
  let w53 = wr(w52, 53, 108) in
  let w54 = wr(w53, 54, 115) in
  let w55 = wr(w54, 55, 101) in
  let w56 = wr(w55, 56, 10) in
  let res = validate_buf(w56, 57) in
  let ec = rd(res, 1025) in
  record_test(res, 40, ec != 0 ? 1 : 0);

fn test_41(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 103) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 102) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 10) in
  let res = validate_buf(w12, 13) in
  let ec = rd(res, 1025) in
  record_test(res, 41, ec != 0 ? 1 : 0);

fn test_42(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 103) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 102) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 13) in
  let w13 = wr(w12, 13, 32) in
  let w14 = wr(w13, 14, 32) in
  let w15 = wr(w14, 15, 98) in
  let w16 = wr(w15, 16, 97) in
  let w17 = wr(w16, 17, 100) in
  let w18 = wr(w17, 18, 32) in
  let w19 = wr(w18, 19, 61) in
  let w20 = wr(w19, 20, 32) in
  let w21 = wr(w20, 21, 49) in
  let w22 = wr(w21, 22, 10) in
  let w23 = wr(w22, 23, 125) in
  let w24 = wr(w23, 24, 10) in
  let res = validate_buf(w24, 25) in
  let ec = rd(res, 1025) in
  record_test(res, 42, ec != 0 ? 1 : 0);

fn test_43(s:ints) -> ints =
  let w0 = wr(s, 0, 117) in
  let w1 = wr(w0, 1, 115) in
  let w2 = wr(w1, 2, 97) in
  let w3 = wr(w2, 3, 103) in
  let w4 = wr(w3, 4, 101) in
  let w5 = wr(w4, 5, 95) in
  let w6 = wr(w5, 6, 102) in
  let w7 = wr(w6, 7, 105) in
  let w8 = wr(w7, 8, 108) in
  let w9 = wr(w8, 9, 101) in
  let w10 = wr(w9, 10, 32) in
  let w11 = wr(w10, 11, 123) in
  let w12 = wr(w11, 12, 0) in
  let w13 = wr(w12, 13, 125) in
  let w14 = wr(w13, 14, 10) in
  let res = validate_buf(w14, 15) in
  let ec = rd(res, 1025) in
  record_test(res, 43, ec != 0 ? 1 : 0);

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
  let h7 = wr(h6, 7943, 1229149012) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  let ok_all = passed == 44 ? 1 : 0 in
  wr(r3, 7936, ok_all);
