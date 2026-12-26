// Standalone pure-GS zero-libc HashiCorp Consul Template HCL config validator
// Subsystem: selfhost-pure-gs/integrations/consul-template-hcl-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..1023     input bytes
//   1024..1034  parser state scalars
//   1040..1051  singleton seen flags (12 slots)
//   7936..7943  output header (pass_all, passed, total, 999, 1, 1, 1, 0x43544D50)
//   7944..7987  per-test pass flags (44 tests)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || b == 95) ? 1 : 0;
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
  (kl == 6 && c0 == 99 && c1 == 111 && c2 == 110 && c3 == 115 && c4 == 117 && c5 == 108) ? 0 :
  (kl == 5 && c0 == 118 && c1 == 97 && c2 == 117 && c3 == 108 && c4 == 116) ? 1 :
  (kl == 6 && c0 == 115 && c1 == 121 && c2 == 115 && c3 == 108 && c4 == 111 && c5 == 103) ? 2 :
  (kl == 11 && c0 == 100 && c1 == 101 && c2 == 100 && c3 == 117 && c4 == 112 && c5 == 108 && c6 == 105 && c7 == 99 && c8 == 97 && c9 == 116 && c10 == 101) ? 3 :
  (kl == 4 && c0 == 101 && c1 == 120 && c2 == 101 && c3 == 99) ? 4 :
  (kl == 4 && c0 == 119 && c1 == 97 && c2 == 105 && c3 == 116) ? 5 :
  (kl == 8 && c0 == 116 && c1 == 101 && c2 == 109 && c3 == 112 && c4 == 108 && c5 == 97 && c6 == 116 && c7 == 101) ? 6 :
  (kl == 9 && c0 == 108 && c1 == 111 && c2 == 103 && c3 == 95 && c4 == 108 && c5 == 101 && c6 == 118 && c7 == 101 && c8 == 108) ? 7 :
  (kl == 8 && c0 == 112 && c1 == 105 && c2 == 100 && c3 == 95 && c4 == 102 && c5 == 105 && c6 == 108 && c7 == 101) ? 8 :
  (kl == 13 && c0 == 114 && c1 == 101 && c2 == 108 && c3 == 111 && c4 == 97 && c5 == 100 && c6 == 95 && c7 == 115 && c8 == 105 && c9 == 103 && c10 == 110 && c11 == 97 && c12 == 108) ? 9 :
  (kl == 11 && c0 == 107 && c1 == 105 && c2 == 108 && c3 == 108 && c4 == 95 && c5 == 115 && c6 == 105 && c7 == 103 && c8 == 110 && c9 == 97 && c10 == 108) ? 10 :
  (kl == 9 && c0 == 109 && c1 == 97 && c2 == 120 && c3 == 95 && c4 == 115 && c5 == 116 && c6 == 97 && c7 == 108 && c8 == 101) ? 11 :
  (kl == 20 && c0 == 101 && c1 == 114 && c2 == 114 && c3 == 95 && c4 == 111 && c5 == 110 && c6 == 95 && c7 == 102 && c8 == 97 && c9 == 105 && c10 == 108 && c11 == 101 && c12 == 100 && c13 == 95 && c14 == 108 && c15 == 111 && c16 == 111 && c17 == 107 && c18 == 117 && c19 == 112) ? 12 :
  -1;

fn item_kind(iid:int) -> int =
  iid == 0 ? 1 :
  iid == 1 ? 1 :
  iid == 2 ? 1 :
  iid == 3 ? 1 :
  iid == 4 ? 1 :
  iid == 5 ? 4 :
  iid == 6 ? 2 :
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
  iid == 5 ? 5 :
  iid == 6 ? -1 :
  iid == 7 ? 6 :
  iid == 8 ? 7 :
  iid == 9 ? 8 :
  iid == 10 ? 9 :
  iid == 11 ? 10 :
  iid == 12 ? 11 :
  -1;

fn set_err(s:ints, code:int) -> ints = wr(s, 1025, code);

fn start_comment(s:ints, ret:int) -> ints =
  wr(wr(s, 1034, ret), 1024, 6);

fn start_slash(s:ints, ret:int) -> ints =
  wr(wr(s, 1034, ret), 1024, 9);

fn start_str(s:ints, ret:int) -> ints =
  wr(wr(s, 1033, ret), 1024, 7);

fn step_s0(s:ints, b:int, i:int) -> ints =
  (is_ws(b) == 1 || b == 10) ? s :
  b == 35 ? start_comment(s, 0) :
  b == 47 ? start_slash(s, 0) :
  is_id(b) == 1 ? wr(wr(s, 1028, i), 1024, 1) :
  set_err(s, 1);

fn open_block(s:ints) -> ints =
  let d = rd(s, 1026) in
  wr(wr(s, 1026, d + 1), 1024, 5);

fn open_assign(s:ints) -> ints =
  wr(wr(s, 1032, 0), 1024, 3);

fn step_s2(s:ints, b:int) -> ints =
  let k = rd(s, 1030) in
  is_ws(b) == 1 ? s :
  b == 61 ? ((k == 3 || k == 4) ? open_assign(s) : set_err(s, 20)) :
  b == 123 ? ((k == 1 || k == 2 || k == 4) ? open_block(s) : set_err(s, 21)) :
  set_err(s, 22);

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
  let s1 = slot >= 0 ? wr(s, 1040 + slot, 1) : s in
  let s2 = wr(s1, 1030, kind) in
  let s3 = wr(s2, 1024, 2) in
  step_s2(s3, b);

fn step_s1(s:ints, b:int, i:int) -> ints =
  is_id(b) == 1 ? s : step_s1_end(s, b, i);

fn step_s3_val(s:ints, b:int) -> ints =
  let s1 = wr(s, 1032, 1) in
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

fn close_block_brace(s:ints) -> ints =
  let d = rd(s, 1026) in
  let nd = d - 1 in
  d <= 0 ? set_err(s, 40) :
  wr(wr(s, 1026, nd), 1024, nd == 0 ? 0 : 5);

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
  b == 34 ? wr(s, 1024, ret) : s;

fn step_s8(s:ints, b:int) -> ints =
  wr(s, 1024, 7);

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
  let s1 = wr(s, 1031, b == 13 ? 1 : 0) in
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
  let z0 = wr(s10, 1040, 0) in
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
  wr(z10, 1051, 0);

fn verify_eof(s:ints) -> ints =
  let err = rd(s, 1025) in
  let st = rd(s, 1024) in
  let d = rd(s, 1026) in
  let pcr = rd(s, 1031) in
  err != 0 ? s :
  pcr == 1 ? set_err(s, 92) :
  (st == 7 || st == 8) ? set_err(s, 93) :
  d != 0 ? set_err(s, 94) :
  (st == 1 || st == 2 || st == 3 || st == 9) ? set_err(s, 95) :
  s;

fn verify_buf(s:ints, n:int) -> ints =
  let s0 = init_state(s) in
  let s1 = (n < 0 || n > 1024) ? set_err(s0, 98) : iterate(step_byte, n, s0, 0) in
  verify_eof(s1);

fn record_test(s:ints, tid:int, exp:int) -> ints =
  let err = rd(s, 1025) in
  let got = err == 0 ? 1 : 0 in
  let ok = got == exp ? 1 : 0 in
  let p = rd(s, 7937) in
  let s1 = wr(s, 7944 + tid, ok) in
  wr(s1, 7937, p + ok);

fn load_t0(s:ints) -> ints =
  let s0 = wr(s, 0, 10) in
  let s1 = wr(s0, 1, 32) in
  let s2 = wr(s1, 2, 32) in
  let s3 = wr(s2, 3, 9) in
  let s4 = wr(s3, 4, 32) in
  let s5 = wr(s4, 5, 10) in
  s5;
fn load_t1(s:ints) -> ints =
  let s0 = wr(s, 0, 35) in
  let s1 = wr(s0, 1, 32) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 110) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 117) in
  let s7 = wr(s6, 7, 108) in
  let s8 = wr(s7, 8, 45) in
  let s9 = wr(s8, 9, 116) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 109) in
  let s12 = wr(s11, 12, 112) in
  let s13 = wr(s12, 13, 108) in
  let s14 = wr(s13, 14, 97) in
  let s15 = wr(s14, 15, 116) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 99) in
  let s19 = wr(s18, 19, 111) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 102) in
  let s22 = wr(s21, 22, 105) in
  let s23 = wr(s22, 23, 103) in
  let s24 = wr(s23, 24, 10) in
  let s25 = wr(s24, 25, 108) in
  let s26 = wr(s25, 26, 111) in
  let s27 = wr(s26, 27, 103) in
  let s28 = wr(s27, 28, 95) in
  let s29 = wr(s28, 29, 108) in
  let s30 = wr(s29, 30, 101) in
  let s31 = wr(s30, 31, 118) in
  let s32 = wr(s31, 32, 101) in
  let s33 = wr(s32, 33, 108) in
  let s34 = wr(s33, 34, 32) in
  let s35 = wr(s34, 35, 61) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 34) in
  let s38 = wr(s37, 38, 105) in
  let s39 = wr(s38, 39, 110) in
  let s40 = wr(s39, 40, 102) in
  let s41 = wr(s40, 41, 111) in
  let s42 = wr(s41, 42, 34) in
  let s43 = wr(s42, 43, 10) in
  s43;
fn load_t2(s:ints) -> ints =
  let s0 = wr(s, 0, 47) in
  let s1 = wr(s0, 1, 47) in
  let s2 = wr(s1, 2, 32) in
  let s3 = wr(s2, 3, 99) in
  let s4 = wr(s3, 4, 111) in
  let s5 = wr(s4, 5, 110) in
  let s6 = wr(s5, 6, 115) in
  let s7 = wr(s6, 7, 117) in
  let s8 = wr(s7, 8, 108) in
  let s9 = wr(s8, 9, 45) in
  let s10 = wr(s9, 10, 116) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 109) in
  let s13 = wr(s12, 13, 112) in
  let s14 = wr(s13, 14, 108) in
  let s15 = wr(s14, 15, 97) in
  let s16 = wr(s15, 16, 116) in
  let s17 = wr(s16, 17, 101) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 99) in
  let s20 = wr(s19, 20, 111) in
  let s21 = wr(s20, 21, 110) in
  let s22 = wr(s21, 22, 102) in
  let s23 = wr(s22, 23, 105) in
  let s24 = wr(s23, 24, 103) in
  let s25 = wr(s24, 25, 10) in
  let s26 = wr(s25, 26, 108) in
  let s27 = wr(s26, 27, 111) in
  let s28 = wr(s27, 28, 103) in
  let s29 = wr(s28, 29, 95) in
  let s30 = wr(s29, 30, 108) in
  let s31 = wr(s30, 31, 101) in
  let s32 = wr(s31, 32, 118) in
  let s33 = wr(s32, 33, 101) in
  let s34 = wr(s33, 34, 108) in
  let s35 = wr(s34, 35, 32) in
  let s36 = wr(s35, 36, 61) in
  let s37 = wr(s36, 37, 32) in
  let s38 = wr(s37, 38, 34) in
  let s39 = wr(s38, 39, 100) in
  let s40 = wr(s39, 40, 101) in
  let s41 = wr(s40, 41, 98) in
  let s42 = wr(s41, 42, 117) in
  let s43 = wr(s42, 43, 103) in
  let s44 = wr(s43, 44, 34) in
  let s45 = wr(s44, 45, 10) in
  s45;
fn load_t3(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 103) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 118) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 108) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 61) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 119) in
  let s14 = wr(s13, 14, 97) in
  let s15 = wr(s14, 15, 114) in
  let s16 = wr(s15, 16, 110) in
  let s17 = wr(s16, 17, 34) in
  let s18 = wr(s17, 18, 10) in
  s18;
fn load_t4(s:ints) -> ints =
  let s0 = wr(s, 0, 112) in
  let s1 = wr(s0, 1, 105) in
  let s2 = wr(s1, 2, 100) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 102) in
  let s5 = wr(s4, 5, 105) in
  let s6 = wr(s5, 6, 108) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 61) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 47) in
  let s13 = wr(s12, 13, 118) in
  let s14 = wr(s13, 14, 97) in
  let s15 = wr(s14, 15, 114) in
  let s16 = wr(s15, 16, 47) in
  let s17 = wr(s16, 17, 114) in
  let s18 = wr(s17, 18, 117) in
  let s19 = wr(s18, 19, 110) in
  let s20 = wr(s19, 20, 47) in
  let s21 = wr(s20, 21, 99) in
  let s22 = wr(s21, 22, 116) in
  let s23 = wr(s22, 23, 46) in
  let s24 = wr(s23, 24, 112) in
  let s25 = wr(s24, 25, 105) in
  let s26 = wr(s25, 26, 100) in
  let s27 = wr(s26, 27, 34) in
  let s28 = wr(s27, 28, 10) in
  s28;
fn load_t5(s:ints) -> ints =
  let s0 = wr(s, 0, 114) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 108) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 100) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 115) in
  let s8 = wr(s7, 8, 105) in
  let s9 = wr(s8, 9, 103) in
  let s10 = wr(s9, 10, 110) in
  let s11 = wr(s10, 11, 97) in
  let s12 = wr(s11, 12, 108) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 61) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 83) in
  let s18 = wr(s17, 18, 73) in
  let s19 = wr(s18, 19, 71) in
  let s20 = wr(s19, 20, 72) in
  let s21 = wr(s20, 21, 85) in
  let s22 = wr(s21, 22, 80) in
  let s23 = wr(s22, 23, 34) in
  let s24 = wr(s23, 24, 10) in
  s24;
fn load_t6(s:ints) -> ints =
  let s0 = wr(s, 0, 107) in
  let s1 = wr(s0, 1, 105) in
  let s2 = wr(s1, 2, 108) in
  let s3 = wr(s2, 3, 108) in
  let s4 = wr(s3, 4, 95) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 105) in
  let s7 = wr(s6, 7, 103) in
  let s8 = wr(s7, 8, 110) in
  let s9 = wr(s8, 9, 97) in
  let s10 = wr(s9, 10, 108) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 61) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 83) in
  let s16 = wr(s15, 16, 73) in
  let s17 = wr(s16, 17, 71) in
  let s18 = wr(s17, 18, 84) in
  let s19 = wr(s18, 19, 69) in
  let s20 = wr(s19, 20, 82) in
  let s21 = wr(s20, 21, 77) in
  let s22 = wr(s21, 22, 34) in
  let s23 = wr(s22, 23, 10) in
  s23;
fn load_t7(s:ints) -> ints =
  let s0 = wr(s, 0, 109) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 120) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 115) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 97) in
  let s7 = wr(s6, 7, 108) in
  let s8 = wr(s7, 8, 101) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 61) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 49) in
  let s14 = wr(s13, 14, 48) in
  let s15 = wr(s14, 15, 109) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 10) in
  s17;
fn load_t8(s:ints) -> ints =
  let s0 = wr(s, 0, 101) in
  let s1 = wr(s0, 1, 114) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 111) in
  let s5 = wr(s4, 5, 110) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 102) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 105) in
  let s10 = wr(s9, 10, 108) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 100) in
  let s13 = wr(s12, 13, 95) in
  let s14 = wr(s13, 14, 108) in
  let s15 = wr(s14, 15, 111) in
  let s16 = wr(s15, 16, 111) in
  let s17 = wr(s16, 17, 107) in
  let s18 = wr(s17, 18, 117) in
  let s19 = wr(s18, 19, 112) in
  let s20 = wr(s19, 20, 32) in
  let s21 = wr(s20, 21, 61) in
  let s22 = wr(s21, 22, 32) in
  let s23 = wr(s22, 23, 116) in
  let s24 = wr(s23, 24, 114) in
  let s25 = wr(s24, 25, 117) in
  let s26 = wr(s25, 26, 101) in
  let s27 = wr(s26, 27, 10) in
  s27;
fn load_t9(s:ints) -> ints =
  let s0 = wr(s, 0, 99) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 115) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 108) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 97) in
  let s12 = wr(s11, 12, 100) in
  let s13 = wr(s12, 13, 100) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 101) in
  let s16 = wr(s15, 16, 115) in
  let s17 = wr(s16, 17, 115) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 61) in
  let s20 = wr(s19, 20, 32) in
  let s21 = wr(s20, 21, 34) in
  let s22 = wr(s21, 22, 49) in
  let s23 = wr(s22, 23, 50) in
  let s24 = wr(s23, 24, 55) in
  let s25 = wr(s24, 25, 46) in
  let s26 = wr(s25, 26, 48) in
  let s27 = wr(s26, 27, 46) in
  let s28 = wr(s27, 28, 48) in
  let s29 = wr(s28, 29, 46) in
  let s30 = wr(s29, 30, 49) in
  let s31 = wr(s30, 31, 58) in
  let s32 = wr(s31, 32, 56) in
  let s33 = wr(s32, 33, 53) in
  let s34 = wr(s33, 34, 48) in
  let s35 = wr(s34, 35, 48) in
  let s36 = wr(s35, 36, 34) in
  let s37 = wr(s36, 37, 10) in
  let s38 = wr(s37, 38, 125) in
  let s39 = wr(s38, 39, 10) in
  s39;
fn load_t10(s:ints) -> ints =
  let s0 = wr(s, 0, 118) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 117) in
  let s3 = wr(s2, 3, 108) in
  let s4 = wr(s3, 4, 116) in
  let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 123) in
  let s7 = wr(s6, 7, 10) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 100) in
  let s12 = wr(s11, 12, 100) in
  let s13 = wr(s12, 13, 114) in
  let s14 = wr(s13, 14, 101) in
  let s15 = wr(s14, 15, 115) in
  let s16 = wr(s15, 16, 115) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 61) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 34) in
  let s21 = wr(s20, 21, 104) in
  let s22 = wr(s21, 22, 116) in
  let s23 = wr(s22, 23, 116) in
  let s24 = wr(s23, 24, 112) in
  let s25 = wr(s24, 25, 115) in
  let s26 = wr(s25, 26, 58) in
  let s27 = wr(s26, 27, 47) in
  let s28 = wr(s27, 28, 47) in
  let s29 = wr(s28, 29, 49) in
  let s30 = wr(s29, 30, 50) in
  let s31 = wr(s30, 31, 55) in
  let s32 = wr(s31, 32, 46) in
  let s33 = wr(s32, 33, 48) in
  let s34 = wr(s33, 34, 46) in
  let s35 = wr(s34, 35, 48) in
  let s36 = wr(s35, 36, 46) in
  let s37 = wr(s36, 37, 49) in
  let s38 = wr(s37, 38, 58) in
  let s39 = wr(s38, 39, 56) in
  let s40 = wr(s39, 40, 50) in
  let s41 = wr(s40, 41, 48) in
  let s42 = wr(s41, 42, 48) in
  let s43 = wr(s42, 43, 34) in
  let s44 = wr(s43, 44, 10) in
  let s45 = wr(s44, 45, 125) in
  let s46 = wr(s45, 46, 10) in
  s46;
fn load_t11(s:ints) -> ints =
  let s0 = wr(s, 0, 115) in
  let s1 = wr(s0, 1, 121) in
  let s2 = wr(s1, 2, 115) in
  let s3 = wr(s2, 3, 108) in
  let s4 = wr(s3, 4, 111) in
  let s5 = wr(s4, 5, 103) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 110) in
  let s13 = wr(s12, 13, 97) in
  let s14 = wr(s13, 14, 98) in
  let s15 = wr(s14, 15, 108) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 100) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 61) in
  let s20 = wr(s19, 20, 32) in
  let s21 = wr(s20, 21, 116) in
  let s22 = wr(s21, 22, 114) in
  let s23 = wr(s22, 23, 117) in
  let s24 = wr(s23, 24, 101) in
  let s25 = wr(s24, 25, 10) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 32) in
  let s28 = wr(s27, 28, 102) in
  let s29 = wr(s28, 29, 97) in
  let s30 = wr(s29, 30, 99) in
  let s31 = wr(s30, 31, 105) in
  let s32 = wr(s31, 32, 108) in
  let s33 = wr(s32, 33, 105) in
  let s34 = wr(s33, 34, 116) in
  let s35 = wr(s34, 35, 121) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 61) in
  let s38 = wr(s37, 38, 32) in
  let s39 = wr(s38, 39, 34) in
  let s40 = wr(s39, 40, 76) in
  let s41 = wr(s40, 41, 79) in
  let s42 = wr(s41, 42, 67) in
  let s43 = wr(s42, 43, 65) in
  let s44 = wr(s43, 44, 76) in
  let s45 = wr(s44, 45, 53) in
  let s46 = wr(s45, 46, 34) in
  let s47 = wr(s46, 47, 10) in
  let s48 = wr(s47, 48, 125) in
  let s49 = wr(s48, 49, 10) in
  s49;
fn load_t12(s:ints) -> ints =
  let s0 = wr(s, 0, 100) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 100) in
  let s3 = wr(s2, 3, 117) in
  let s4 = wr(s3, 4, 112) in
  let s5 = wr(s4, 5, 108) in
  let s6 = wr(s5, 6, 105) in
  let s7 = wr(s6, 7, 99) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 116) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 123) in
  let s13 = wr(s12, 13, 10) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 110) in
  let s18 = wr(s17, 18, 97) in
  let s19 = wr(s18, 19, 98) in
  let s20 = wr(s19, 20, 108) in
  let s21 = wr(s20, 21, 101) in
  let s22 = wr(s21, 22, 100) in
  let s23 = wr(s22, 23, 32) in
  let s24 = wr(s23, 24, 61) in
  let s25 = wr(s24, 25, 32) in
  let s26 = wr(s25, 26, 116) in
  let s27 = wr(s26, 27, 114) in
  let s28 = wr(s27, 28, 117) in
  let s29 = wr(s28, 29, 101) in
  let s30 = wr(s29, 30, 10) in
  let s31 = wr(s30, 31, 32) in
  let s32 = wr(s31, 32, 32) in
  let s33 = wr(s32, 33, 112) in
  let s34 = wr(s33, 34, 114) in
  let s35 = wr(s34, 35, 101) in
  let s36 = wr(s35, 36, 102) in
  let s37 = wr(s36, 37, 105) in
  let s38 = wr(s37, 38, 120) in
  let s39 = wr(s38, 39, 32) in
  let s40 = wr(s39, 40, 61) in
  let s41 = wr(s40, 41, 32) in
  let s42 = wr(s41, 42, 34) in
  let s43 = wr(s42, 43, 99) in
  let s44 = wr(s43, 44, 116) in
  let s45 = wr(s44, 45, 47) in
  let s46 = wr(s45, 46, 100) in
  let s47 = wr(s46, 47, 97) in
  let s48 = wr(s47, 48, 116) in
  let s49 = wr(s48, 49, 97) in
  let s50 = wr(s49, 50, 47) in
  let s51 = wr(s50, 51, 34) in
  let s52 = wr(s51, 52, 10) in
  let s53 = wr(s52, 53, 125) in
  let s54 = wr(s53, 54, 10) in
  s54;
fn load_t13(s:ints) -> ints =
  let s0 = wr(s, 0, 101) in
  let s1 = wr(s0, 1, 120) in
  let s2 = wr(s1, 2, 101) in
  let s3 = wr(s2, 3, 99) in
  let s4 = wr(s3, 4, 32) in
  let s5 = wr(s4, 5, 123) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 32) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 99) in
  let s10 = wr(s9, 10, 111) in
  let s11 = wr(s10, 11, 109) in
  let s12 = wr(s11, 12, 109) in
  let s13 = wr(s12, 13, 97) in
  let s14 = wr(s13, 14, 110) in
  let s15 = wr(s14, 15, 100) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 61) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 34) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 103) in
  let s22 = wr(s21, 22, 105) in
  let s23 = wr(s22, 23, 110) in
  let s24 = wr(s23, 24, 120) in
  let s25 = wr(s24, 25, 32) in
  let s26 = wr(s25, 26, 45) in
  let s27 = wr(s26, 27, 115) in
  let s28 = wr(s27, 28, 32) in
  let s29 = wr(s28, 29, 114) in
  let s30 = wr(s29, 30, 101) in
  let s31 = wr(s30, 31, 108) in
  let s32 = wr(s31, 32, 111) in
  let s33 = wr(s32, 33, 97) in
  let s34 = wr(s33, 34, 100) in
  let s35 = wr(s34, 35, 34) in
  let s36 = wr(s35, 36, 10) in
  let s37 = wr(s36, 37, 125) in
  let s38 = wr(s37, 38, 10) in
  s38;
fn load_t14(s:ints) -> ints =
  let s0 = wr(s, 0, 119) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 105) in
  let s3 = wr(s2, 3, 116) in
  let s4 = wr(s3, 4, 32) in
  let s5 = wr(s4, 5, 123) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 32) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 105) in
  let s11 = wr(s10, 11, 110) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 61) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 53) in
  let s17 = wr(s16, 17, 115) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 10) in
  let s20 = wr(s19, 20, 32) in
  let s21 = wr(s20, 21, 32) in
  let s22 = wr(s21, 22, 109) in
  let s23 = wr(s22, 23, 97) in
  let s24 = wr(s23, 24, 120) in
  let s25 = wr(s24, 25, 32) in
  let s26 = wr(s25, 26, 61) in
  let s27 = wr(s26, 27, 32) in
  let s28 = wr(s27, 28, 34) in
  let s29 = wr(s28, 29, 49) in
  let s30 = wr(s29, 30, 48) in
  let s31 = wr(s30, 31, 115) in
  let s32 = wr(s31, 32, 34) in
  let s33 = wr(s32, 33, 10) in
  let s34 = wr(s33, 34, 125) in
  let s35 = wr(s34, 35, 10) in
  s35;
fn load_t15(s:ints) -> ints =
  let s0 = wr(s, 0, 119) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 105) in
  let s3 = wr(s2, 3, 116) in
  let s4 = wr(s3, 4, 32) in
  let s5 = wr(s4, 5, 61) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 34) in
  let s8 = wr(s7, 8, 53) in
  let s9 = wr(s8, 9, 115) in
  let s10 = wr(s9, 10, 58) in
  let s11 = wr(s10, 11, 49) in
  let s12 = wr(s11, 12, 48) in
  let s13 = wr(s12, 13, 115) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 10) in
  s15;
fn load_t16(s:ints) -> ints =
  let s0 = wr(s, 0, 116) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 109) in
  let s3 = wr(s2, 3, 112) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 97) in
  let s6 = wr(s5, 6, 116) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 123) in
  let s10 = wr(s9, 10, 10) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 115) in
  let s14 = wr(s13, 14, 111) in
  let s15 = wr(s14, 15, 117) in
  let s16 = wr(s15, 16, 114) in
  let s17 = wr(s16, 17, 99) in
  let s18 = wr(s17, 18, 101) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 61) in
  let s21 = wr(s20, 21, 32) in
  let s22 = wr(s21, 22, 34) in
  let s23 = wr(s22, 23, 47) in
  let s24 = wr(s23, 24, 105) in
  let s25 = wr(s24, 25, 110) in
  let s26 = wr(s25, 26, 46) in
  let s27 = wr(s26, 27, 99) in
  let s28 = wr(s27, 28, 116) in
  let s29 = wr(s28, 29, 109) in
  let s30 = wr(s29, 30, 112) in
  let s31 = wr(s30, 31, 108) in
  let s32 = wr(s31, 32, 34) in
  let s33 = wr(s32, 33, 10) in
  let s34 = wr(s33, 34, 32) in
  let s35 = wr(s34, 35, 32) in
  let s36 = wr(s35, 36, 100) in
  let s37 = wr(s36, 37, 101) in
  let s38 = wr(s37, 38, 115) in
  let s39 = wr(s38, 39, 116) in
  let s40 = wr(s39, 40, 105) in
  let s41 = wr(s40, 41, 110) in
  let s42 = wr(s41, 42, 97) in
  let s43 = wr(s42, 43, 116) in
  let s44 = wr(s43, 44, 105) in
  let s45 = wr(s44, 45, 111) in
  let s46 = wr(s45, 46, 110) in
  let s47 = wr(s46, 47, 32) in
  let s48 = wr(s47, 48, 61) in
  let s49 = wr(s48, 49, 32) in
  let s50 = wr(s49, 50, 34) in
  let s51 = wr(s50, 51, 47) in
  let s52 = wr(s51, 52, 111) in
  let s53 = wr(s52, 53, 117) in
  let s54 = wr(s53, 54, 116) in
  let s55 = wr(s54, 55, 46) in
  let s56 = wr(s55, 56, 99) in
  let s57 = wr(s56, 57, 111) in
  let s58 = wr(s57, 58, 110) in
  let s59 = wr(s58, 59, 102) in
  let s60 = wr(s59, 60, 34) in
  let s61 = wr(s60, 61, 10) in
  let s62 = wr(s61, 62, 125) in
  let s63 = wr(s62, 63, 10) in
  s63;
fn load_t17(s:ints) -> ints =
  let s0 = wr(s, 0, 116) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 109) in
  let s3 = wr(s2, 3, 112) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 97) in
  let s6 = wr(s5, 6, 116) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 123) in
  let s10 = wr(s9, 10, 10) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 115) in
  let s14 = wr(s13, 14, 111) in
  let s15 = wr(s14, 15, 117) in
  let s16 = wr(s15, 16, 114) in
  let s17 = wr(s16, 17, 99) in
  let s18 = wr(s17, 18, 101) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 61) in
  let s21 = wr(s20, 21, 32) in
  let s22 = wr(s21, 22, 34) in
  let s23 = wr(s22, 23, 47) in
  let s24 = wr(s23, 24, 97) in
  let s25 = wr(s24, 25, 34) in
  let s26 = wr(s25, 26, 10) in
  let s27 = wr(s26, 27, 125) in
  let s28 = wr(s27, 28, 10) in
  let s29 = wr(s28, 29, 116) in
  let s30 = wr(s29, 30, 101) in
  let s31 = wr(s30, 31, 109) in
  let s32 = wr(s31, 32, 112) in
  let s33 = wr(s32, 33, 108) in
  let s34 = wr(s33, 34, 97) in
  let s35 = wr(s34, 35, 116) in
  let s36 = wr(s35, 36, 101) in
  let s37 = wr(s36, 37, 32) in
  let s38 = wr(s37, 38, 123) in
  let s39 = wr(s38, 39, 10) in
  let s40 = wr(s39, 40, 32) in
  let s41 = wr(s40, 41, 32) in
  let s42 = wr(s41, 42, 115) in
  let s43 = wr(s42, 43, 111) in
  let s44 = wr(s43, 44, 117) in
  let s45 = wr(s44, 45, 114) in
  let s46 = wr(s45, 46, 99) in
  let s47 = wr(s46, 47, 101) in
  let s48 = wr(s47, 48, 32) in
  let s49 = wr(s48, 49, 61) in
  let s50 = wr(s49, 50, 32) in
  let s51 = wr(s50, 51, 34) in
  let s52 = wr(s51, 52, 47) in
  let s53 = wr(s52, 53, 98) in
  let s54 = wr(s53, 54, 34) in
  let s55 = wr(s54, 55, 10) in
  let s56 = wr(s55, 56, 125) in
  let s57 = wr(s56, 57, 10) in
  s57;
fn load_t18(s:ints) -> ints =
  let s0 = wr(s, 0, 118) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 117) in
  let s3 = wr(s2, 3, 108) in
  let s4 = wr(s3, 4, 116) in
  let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 123) in
  let s7 = wr(s6, 7, 10) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 115) in
  let s11 = wr(s10, 11, 115) in
  let s12 = wr(s11, 12, 108) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 123) in
  let s15 = wr(s14, 15, 10) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 101) in
  let s21 = wr(s20, 21, 110) in
  let s22 = wr(s21, 22, 97) in
  let s23 = wr(s22, 23, 98) in
  let s24 = wr(s23, 24, 108) in
  let s25 = wr(s24, 25, 101) in
  let s26 = wr(s25, 26, 100) in
  let s27 = wr(s26, 27, 32) in
  let s28 = wr(s27, 28, 61) in
  let s29 = wr(s28, 29, 32) in
  let s30 = wr(s29, 30, 116) in
  let s31 = wr(s30, 31, 114) in
  let s32 = wr(s31, 32, 117) in
  let s33 = wr(s32, 33, 101) in
  let s34 = wr(s33, 34, 10) in
  let s35 = wr(s34, 35, 32) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 125) in
  let s38 = wr(s37, 38, 10) in
  let s39 = wr(s38, 39, 125) in
  let s40 = wr(s39, 40, 10) in
  s40;
fn load_t19(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 103) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 118) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 108) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 61) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 105) in
  let s14 = wr(s13, 14, 110) in
  let s15 = wr(s14, 15, 102) in
  let s16 = wr(s15, 16, 111) in
  let s17 = wr(s16, 17, 34) in
  let s18 = wr(s17, 18, 13) in
  let s19 = wr(s18, 19, 10) in
  let s20 = wr(s19, 20, 99) in
  let s21 = wr(s20, 21, 111) in
  let s22 = wr(s21, 22, 110) in
  let s23 = wr(s22, 23, 115) in
  let s24 = wr(s23, 24, 117) in
  let s25 = wr(s24, 25, 108) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 123) in
  let s28 = wr(s27, 28, 13) in
  let s29 = wr(s28, 29, 10) in
  let s30 = wr(s29, 30, 32) in
  let s31 = wr(s30, 31, 32) in
  let s32 = wr(s31, 32, 97) in
  let s33 = wr(s32, 33, 100) in
  let s34 = wr(s33, 34, 100) in
  let s35 = wr(s34, 35, 114) in
  let s36 = wr(s35, 36, 101) in
  let s37 = wr(s36, 37, 115) in
  let s38 = wr(s37, 38, 115) in
  let s39 = wr(s38, 39, 32) in
  let s40 = wr(s39, 40, 61) in
  let s41 = wr(s40, 41, 32) in
  let s42 = wr(s41, 42, 34) in
  let s43 = wr(s42, 43, 49) in
  let s44 = wr(s43, 44, 50) in
  let s45 = wr(s44, 45, 55) in
  let s46 = wr(s45, 46, 46) in
  let s47 = wr(s46, 47, 48) in
  let s48 = wr(s47, 48, 46) in
  let s49 = wr(s48, 49, 48) in
  let s50 = wr(s49, 50, 46) in
  let s51 = wr(s50, 51, 49) in
  let s52 = wr(s51, 52, 58) in
  let s53 = wr(s52, 53, 56) in
  let s54 = wr(s53, 54, 53) in
  let s55 = wr(s54, 55, 48) in
  let s56 = wr(s55, 56, 48) in
  let s57 = wr(s56, 57, 34) in
  let s58 = wr(s57, 58, 13) in
  let s59 = wr(s58, 59, 10) in
  let s60 = wr(s59, 60, 125) in
  let s61 = wr(s60, 61, 13) in
  let s62 = wr(s61, 62, 10) in
  s62;
fn load_t20(s:ints) -> ints =
  let s0 = wr(s, 0, 112) in
  let s1 = wr(s0, 1, 105) in
  let s2 = wr(s1, 2, 100) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 102) in
  let s5 = wr(s4, 5, 105) in
  let s6 = wr(s5, 6, 108) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 61) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 47) in
  let s13 = wr(s12, 13, 116) in
  let s14 = wr(s13, 14, 109) in
  let s15 = wr(s14, 15, 112) in
  let s16 = wr(s15, 16, 47) in
  let s17 = wr(s16, 17, 97) in
  let s18 = wr(s17, 18, 92) in
  let s19 = wr(s18, 19, 34) in
  let s20 = wr(s19, 20, 98) in
  let s21 = wr(s20, 21, 46) in
  let s22 = wr(s21, 22, 112) in
  let s23 = wr(s22, 23, 105) in
  let s24 = wr(s23, 24, 100) in
  let s25 = wr(s24, 25, 34) in
  let s26 = wr(s25, 26, 10) in
  s26;
fn load_t21(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 103) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 118) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 108) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 61) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 105) in
  let s14 = wr(s13, 14, 110) in
  let s15 = wr(s14, 15, 102) in
  let s16 = wr(s15, 16, 111) in
  let s17 = wr(s16, 17, 34) in
  let s18 = wr(s17, 18, 10) in
  let s19 = wr(s18, 19, 112) in
  let s20 = wr(s19, 20, 105) in
  let s21 = wr(s20, 21, 100) in
  let s22 = wr(s21, 22, 95) in
  let s23 = wr(s22, 23, 102) in
  let s24 = wr(s23, 24, 105) in
  let s25 = wr(s24, 25, 108) in
  let s26 = wr(s25, 26, 101) in
  let s27 = wr(s26, 27, 32) in
  let s28 = wr(s27, 28, 61) in
  let s29 = wr(s28, 29, 32) in
  let s30 = wr(s29, 30, 34) in
  let s31 = wr(s30, 31, 47) in
  let s32 = wr(s31, 32, 114) in
  let s33 = wr(s32, 33, 117) in
  let s34 = wr(s33, 34, 110) in
  let s35 = wr(s34, 35, 47) in
  let s36 = wr(s35, 36, 99) in
  let s37 = wr(s36, 37, 116) in
  let s38 = wr(s37, 38, 46) in
  let s39 = wr(s38, 39, 112) in
  let s40 = wr(s39, 40, 105) in
  let s41 = wr(s40, 41, 100) in
  let s42 = wr(s41, 42, 34) in
  let s43 = wr(s42, 43, 10) in
  let s44 = wr(s43, 44, 114) in
  let s45 = wr(s44, 45, 101) in
  let s46 = wr(s45, 46, 108) in
  let s47 = wr(s46, 47, 111) in
  let s48 = wr(s47, 48, 97) in
  let s49 = wr(s48, 49, 100) in
  let s50 = wr(s49, 50, 95) in
  let s51 = wr(s50, 51, 115) in
  let s52 = wr(s51, 52, 105) in
  let s53 = wr(s52, 53, 103) in
  let s54 = wr(s53, 54, 110) in
  let s55 = wr(s54, 55, 97) in
  let s56 = wr(s55, 56, 108) in
  let s57 = wr(s56, 57, 32) in
  let s58 = wr(s57, 58, 61) in
  let s59 = wr(s58, 59, 32) in
  let s60 = wr(s59, 60, 34) in
  let s61 = wr(s60, 61, 83) in
  let s62 = wr(s61, 62, 73) in
  let s63 = wr(s62, 63, 71) in
  let s64 = wr(s63, 64, 72) in
  let s65 = wr(s64, 65, 85) in
  let s66 = wr(s65, 66, 80) in
  let s67 = wr(s66, 67, 34) in
  let s68 = wr(s67, 68, 10) in
  let s69 = wr(s68, 69, 107) in
  let s70 = wr(s69, 70, 105) in
  let s71 = wr(s70, 71, 108) in
  let s72 = wr(s71, 72, 108) in
  let s73 = wr(s72, 73, 95) in
  let s74 = wr(s73, 74, 115) in
  let s75 = wr(s74, 75, 105) in
  let s76 = wr(s75, 76, 103) in
  let s77 = wr(s76, 77, 110) in
  let s78 = wr(s77, 78, 97) in
  let s79 = wr(s78, 79, 108) in
  let s80 = wr(s79, 80, 32) in
  let s81 = wr(s80, 81, 61) in
  let s82 = wr(s81, 82, 32) in
  let s83 = wr(s82, 83, 34) in
  let s84 = wr(s83, 84, 83) in
  let s85 = wr(s84, 85, 73) in
  let s86 = wr(s85, 86, 71) in
  let s87 = wr(s86, 87, 84) in
  let s88 = wr(s87, 88, 69) in
  let s89 = wr(s88, 89, 82) in
  let s90 = wr(s89, 90, 77) in
  let s91 = wr(s90, 91, 34) in
  let s92 = wr(s91, 92, 10) in
  let s93 = wr(s92, 93, 109) in
  let s94 = wr(s93, 94, 97) in
  let s95 = wr(s94, 95, 120) in
  let s96 = wr(s95, 96, 95) in
  let s97 = wr(s96, 97, 115) in
  let s98 = wr(s97, 98, 116) in
  let s99 = wr(s98, 99, 97) in
  let s100 = wr(s99, 100, 108) in
  let s101 = wr(s100, 101, 101) in
  let s102 = wr(s101, 102, 32) in
  let s103 = wr(s102, 103, 61) in
  let s104 = wr(s103, 104, 32) in
  let s105 = wr(s104, 105, 34) in
  let s106 = wr(s105, 106, 53) in
  let s107 = wr(s106, 107, 109) in
  let s108 = wr(s107, 108, 34) in
  let s109 = wr(s108, 109, 10) in
  let s110 = wr(s109, 110, 101) in
  let s111 = wr(s110, 111, 114) in
  let s112 = wr(s111, 112, 114) in
  let s113 = wr(s112, 113, 95) in
  let s114 = wr(s113, 114, 111) in
  let s115 = wr(s114, 115, 110) in
  let s116 = wr(s115, 116, 95) in
  let s117 = wr(s116, 117, 102) in
  let s118 = wr(s117, 118, 97) in
  let s119 = wr(s118, 119, 105) in
  let s120 = wr(s119, 120, 108) in
  let s121 = wr(s120, 121, 101) in
  let s122 = wr(s121, 122, 100) in
  let s123 = wr(s122, 123, 95) in
  let s124 = wr(s123, 124, 108) in
  let s125 = wr(s124, 125, 111) in
  let s126 = wr(s125, 126, 111) in
  let s127 = wr(s126, 127, 107) in
  let s128 = wr(s127, 128, 117) in
  let s129 = wr(s128, 129, 112) in
  let s130 = wr(s129, 130, 32) in
  let s131 = wr(s130, 131, 61) in
  let s132 = wr(s131, 132, 32) in
  let s133 = wr(s132, 133, 102) in
  let s134 = wr(s133, 134, 97) in
  let s135 = wr(s134, 135, 108) in
  let s136 = wr(s135, 136, 115) in
  let s137 = wr(s136, 137, 101) in
  let s138 = wr(s137, 138, 10) in
  let s139 = wr(s138, 139, 119) in
  let s140 = wr(s139, 140, 97) in
  let s141 = wr(s140, 141, 105) in
  let s142 = wr(s141, 142, 116) in
  let s143 = wr(s142, 143, 32) in
  let s144 = wr(s143, 144, 61) in
  let s145 = wr(s144, 145, 32) in
  let s146 = wr(s145, 146, 34) in
  let s147 = wr(s146, 147, 50) in
  let s148 = wr(s147, 148, 115) in
  let s149 = wr(s148, 149, 58) in
  let s150 = wr(s149, 150, 49) in
  let s151 = wr(s150, 151, 48) in
  let s152 = wr(s151, 152, 115) in
  let s153 = wr(s152, 153, 34) in
  let s154 = wr(s153, 154, 10) in
  let s155 = wr(s154, 155, 99) in
  let s156 = wr(s155, 156, 111) in
  let s157 = wr(s156, 157, 110) in
  let s158 = wr(s157, 158, 115) in
  let s159 = wr(s158, 159, 117) in
  let s160 = wr(s159, 160, 108) in
  let s161 = wr(s160, 161, 32) in
  let s162 = wr(s161, 162, 123) in
  let s163 = wr(s162, 163, 32) in
  let s164 = wr(s163, 164, 97) in
  let s165 = wr(s164, 165, 100) in
  let s166 = wr(s165, 166, 100) in
  let s167 = wr(s166, 167, 114) in
  let s168 = wr(s167, 168, 101) in
  let s169 = wr(s168, 169, 115) in
  let s170 = wr(s169, 170, 115) in
  let s171 = wr(s170, 171, 32) in
  let s172 = wr(s171, 172, 61) in
  let s173 = wr(s172, 173, 32) in
  let s174 = wr(s173, 174, 34) in
  let s175 = wr(s174, 175, 49) in
  let s176 = wr(s175, 176, 50) in
  let s177 = wr(s176, 177, 55) in
  let s178 = wr(s177, 178, 46) in
  let s179 = wr(s178, 179, 48) in
  let s180 = wr(s179, 180, 46) in
  let s181 = wr(s180, 181, 48) in
  let s182 = wr(s181, 182, 46) in
  let s183 = wr(s182, 183, 49) in
  let s184 = wr(s183, 184, 58) in
  let s185 = wr(s184, 185, 56) in
  let s186 = wr(s185, 186, 53) in
  let s187 = wr(s186, 187, 48) in
  let s188 = wr(s187, 188, 48) in
  let s189 = wr(s188, 189, 34) in
  let s190 = wr(s189, 190, 32) in
  let s191 = wr(s190, 191, 125) in
  let s192 = wr(s191, 192, 10) in
  let s193 = wr(s192, 193, 118) in
  let s194 = wr(s193, 194, 97) in
  let s195 = wr(s194, 195, 117) in
  let s196 = wr(s195, 196, 108) in
  let s197 = wr(s196, 197, 116) in
  let s198 = wr(s197, 198, 32) in
  let s199 = wr(s198, 199, 123) in
  let s200 = wr(s199, 200, 32) in
  let s201 = wr(s200, 201, 97) in
  let s202 = wr(s201, 202, 100) in
  let s203 = wr(s202, 203, 100) in
  let s204 = wr(s203, 204, 114) in
  let s205 = wr(s204, 205, 101) in
  let s206 = wr(s205, 206, 115) in
  let s207 = wr(s206, 207, 115) in
  let s208 = wr(s207, 208, 32) in
  let s209 = wr(s208, 209, 61) in
  let s210 = wr(s209, 210, 32) in
  let s211 = wr(s210, 211, 34) in
  let s212 = wr(s211, 212, 104) in
  let s213 = wr(s212, 213, 116) in
  let s214 = wr(s213, 214, 116) in
  let s215 = wr(s214, 215, 112) in
  let s216 = wr(s215, 216, 58) in
  let s217 = wr(s216, 217, 47) in
  let s218 = wr(s217, 218, 47) in
  let s219 = wr(s218, 219, 49) in
  let s220 = wr(s219, 220, 50) in
  let s221 = wr(s220, 221, 55) in
  let s222 = wr(s221, 222, 46) in
  let s223 = wr(s222, 223, 48) in
  let s224 = wr(s223, 224, 46) in
  let s225 = wr(s224, 225, 48) in
  let s226 = wr(s225, 226, 46) in
  let s227 = wr(s226, 227, 49) in
  let s228 = wr(s227, 228, 58) in
  let s229 = wr(s228, 229, 56) in
  let s230 = wr(s229, 230, 50) in
  let s231 = wr(s230, 231, 48) in
  let s232 = wr(s231, 232, 48) in
  let s233 = wr(s232, 233, 34) in
  let s234 = wr(s233, 234, 32) in
  let s235 = wr(s234, 235, 125) in
  let s236 = wr(s235, 236, 10) in
  let s237 = wr(s236, 237, 115) in
  let s238 = wr(s237, 238, 121) in
  let s239 = wr(s238, 239, 115) in
  let s240 = wr(s239, 240, 108) in
  let s241 = wr(s240, 241, 111) in
  let s242 = wr(s241, 242, 103) in
  let s243 = wr(s242, 243, 32) in
  let s244 = wr(s243, 244, 123) in
  let s245 = wr(s244, 245, 32) in
  let s246 = wr(s245, 246, 101) in
  let s247 = wr(s246, 247, 110) in
  let s248 = wr(s247, 248, 97) in
  let s249 = wr(s248, 249, 98) in
  let s250 = wr(s249, 250, 108) in
  let s251 = wr(s250, 251, 101) in
  let s252 = wr(s251, 252, 100) in
  let s253 = wr(s252, 253, 32) in
  let s254 = wr(s253, 254, 61) in
  let s255 = wr(s254, 255, 32) in
  let s256 = wr(s255, 256, 102) in
  let s257 = wr(s256, 257, 97) in
  let s258 = wr(s257, 258, 108) in
  let s259 = wr(s258, 259, 115) in
  let s260 = wr(s259, 260, 101) in
  let s261 = wr(s260, 261, 32) in
  let s262 = wr(s261, 262, 125) in
  let s263 = wr(s262, 263, 10) in
  let s264 = wr(s263, 264, 100) in
  let s265 = wr(s264, 265, 101) in
  let s266 = wr(s265, 266, 100) in
  let s267 = wr(s266, 267, 117) in
  let s268 = wr(s267, 268, 112) in
  let s269 = wr(s268, 269, 108) in
  let s270 = wr(s269, 270, 105) in
  let s271 = wr(s270, 271, 99) in
  let s272 = wr(s271, 272, 97) in
  let s273 = wr(s272, 273, 116) in
  let s274 = wr(s273, 274, 101) in
  let s275 = wr(s274, 275, 32) in
  let s276 = wr(s275, 276, 123) in
  let s277 = wr(s276, 277, 32) in
  let s278 = wr(s277, 278, 101) in
  let s279 = wr(s278, 279, 110) in
  let s280 = wr(s279, 280, 97) in
  let s281 = wr(s280, 281, 98) in
  let s282 = wr(s281, 282, 108) in
  let s283 = wr(s282, 283, 101) in
  let s284 = wr(s283, 284, 100) in
  let s285 = wr(s284, 285, 32) in
  let s286 = wr(s285, 286, 61) in
  let s287 = wr(s286, 287, 32) in
  let s288 = wr(s287, 288, 116) in
  let s289 = wr(s288, 289, 114) in
  let s290 = wr(s289, 290, 117) in
  let s291 = wr(s290, 291, 101) in
  let s292 = wr(s291, 292, 32) in
  let s293 = wr(s292, 293, 125) in
  let s294 = wr(s293, 294, 10) in
  let s295 = wr(s294, 295, 101) in
  let s296 = wr(s295, 296, 120) in
  let s297 = wr(s296, 297, 101) in
  let s298 = wr(s297, 298, 99) in
  let s299 = wr(s298, 299, 32) in
  let s300 = wr(s299, 300, 123) in
  let s301 = wr(s300, 301, 32) in
  let s302 = wr(s301, 302, 99) in
  let s303 = wr(s302, 303, 111) in
  let s304 = wr(s303, 304, 109) in
  let s305 = wr(s304, 305, 109) in
  let s306 = wr(s305, 306, 97) in
  let s307 = wr(s306, 307, 110) in
  let s308 = wr(s307, 308, 100) in
  let s309 = wr(s308, 309, 32) in
  let s310 = wr(s309, 310, 61) in
  let s311 = wr(s310, 311, 32) in
  let s312 = wr(s311, 312, 34) in
  let s313 = wr(s312, 313, 47) in
  let s314 = wr(s313, 314, 98) in
  let s315 = wr(s314, 315, 105) in
  let s316 = wr(s315, 316, 110) in
  let s317 = wr(s316, 317, 47) in
  let s318 = wr(s317, 318, 116) in
  let s319 = wr(s318, 319, 114) in
  let s320 = wr(s319, 320, 117) in
  let s321 = wr(s320, 321, 101) in
  let s322 = wr(s321, 322, 34) in
  let s323 = wr(s322, 323, 32) in
  let s324 = wr(s323, 324, 125) in
  let s325 = wr(s324, 325, 10) in
  let s326 = wr(s325, 326, 116) in
  let s327 = wr(s326, 327, 101) in
  let s328 = wr(s327, 328, 109) in
  let s329 = wr(s328, 329, 112) in
  let s330 = wr(s329, 330, 108) in
  let s331 = wr(s330, 331, 97) in
  let s332 = wr(s331, 332, 116) in
  let s333 = wr(s332, 333, 101) in
  let s334 = wr(s333, 334, 32) in
  let s335 = wr(s334, 335, 123) in
  let s336 = wr(s335, 336, 32) in
  let s337 = wr(s336, 337, 115) in
  let s338 = wr(s337, 338, 111) in
  let s339 = wr(s338, 339, 117) in
  let s340 = wr(s339, 340, 114) in
  let s341 = wr(s340, 341, 99) in
  let s342 = wr(s341, 342, 101) in
  let s343 = wr(s342, 343, 32) in
  let s344 = wr(s343, 344, 61) in
  let s345 = wr(s344, 345, 32) in
  let s346 = wr(s345, 346, 34) in
  let s347 = wr(s346, 347, 47) in
  let s348 = wr(s347, 348, 97) in
  let s349 = wr(s348, 349, 34) in
  let s350 = wr(s349, 350, 32) in
  let s351 = wr(s350, 351, 100) in
  let s352 = wr(s351, 352, 101) in
  let s353 = wr(s352, 353, 115) in
  let s354 = wr(s353, 354, 116) in
  let s355 = wr(s354, 355, 105) in
  let s356 = wr(s355, 356, 110) in
  let s357 = wr(s356, 357, 97) in
  let s358 = wr(s357, 358, 116) in
  let s359 = wr(s358, 359, 105) in
  let s360 = wr(s359, 360, 111) in
  let s361 = wr(s360, 361, 110) in
  let s362 = wr(s361, 362, 32) in
  let s363 = wr(s362, 363, 61) in
  let s364 = wr(s363, 364, 32) in
  let s365 = wr(s364, 365, 34) in
  let s366 = wr(s365, 366, 47) in
  let s367 = wr(s366, 367, 98) in
  let s368 = wr(s367, 368, 34) in
  let s369 = wr(s368, 369, 32) in
  let s370 = wr(s369, 370, 125) in
  let s371 = wr(s370, 371, 10) in
  s371;
fn load_t22(s:ints) -> ints =
  let s0 = wr(s, 0, 98) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 103) in
  let s3 = wr(s2, 3, 117) in
  let s4 = wr(s3, 4, 115) in
  let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 61) in
  let s7 = wr(s6, 7, 32) in
  let s8 = wr(s7, 8, 34) in
  let s9 = wr(s8, 9, 49) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 10) in
  s11;
fn load_t23(s:ints) -> ints =
  let s0 = wr(s, 0, 110) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 109) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 123) in
  let s7 = wr(s6, 7, 10) in
  let s8 = wr(s7, 8, 125) in
  let s9 = wr(s8, 9, 10) in
  s9;
fn load_t24(s:ints) -> ints =
  let s0 = wr(s, 0, 99) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 115) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 108) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 125) in
  let s10 = wr(s9, 10, 10) in
  let s11 = wr(s10, 11, 99) in
  let s12 = wr(s11, 12, 111) in
  let s13 = wr(s12, 13, 110) in
  let s14 = wr(s13, 14, 115) in
  let s15 = wr(s14, 15, 117) in
  let s16 = wr(s15, 16, 108) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 123) in
  let s19 = wr(s18, 19, 10) in
  let s20 = wr(s19, 20, 125) in
  let s21 = wr(s20, 21, 10) in
  s21;
fn load_t25(s:ints) -> ints =
  let s0 = wr(s, 0, 118) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 117) in
  let s3 = wr(s2, 3, 108) in
  let s4 = wr(s3, 4, 116) in
  let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 123) in
  let s7 = wr(s6, 7, 10) in
  let s8 = wr(s7, 8, 125) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 118) in
  let s11 = wr(s10, 11, 97) in
  let s12 = wr(s11, 12, 117) in
  let s13 = wr(s12, 13, 108) in
  let s14 = wr(s13, 14, 116) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 123) in
  let s17 = wr(s16, 17, 10) in
  let s18 = wr(s17, 18, 125) in
  let s19 = wr(s18, 19, 10) in
  s19;
fn load_t26(s:ints) -> ints =
  let s0 = wr(s, 0, 115) in
  let s1 = wr(s0, 1, 121) in
  let s2 = wr(s1, 2, 115) in
  let s3 = wr(s2, 3, 108) in
  let s4 = wr(s3, 4, 111) in
  let s5 = wr(s4, 5, 103) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 125) in
  let s10 = wr(s9, 10, 10) in
  let s11 = wr(s10, 11, 115) in
  let s12 = wr(s11, 12, 121) in
  let s13 = wr(s12, 13, 115) in
  let s14 = wr(s13, 14, 108) in
  let s15 = wr(s14, 15, 111) in
  let s16 = wr(s15, 16, 103) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 123) in
  let s19 = wr(s18, 19, 10) in
  let s20 = wr(s19, 20, 125) in
  let s21 = wr(s20, 21, 10) in
  s21;
fn load_t27(s:ints) -> ints =
  let s0 = wr(s, 0, 100) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 100) in
  let s3 = wr(s2, 3, 117) in
  let s4 = wr(s3, 4, 112) in
  let s5 = wr(s4, 5, 108) in
  let s6 = wr(s5, 6, 105) in
  let s7 = wr(s6, 7, 99) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 116) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 123) in
  let s13 = wr(s12, 13, 10) in
  let s14 = wr(s13, 14, 125) in
  let s15 = wr(s14, 15, 10) in
  let s16 = wr(s15, 16, 100) in
  let s17 = wr(s16, 17, 101) in
  let s18 = wr(s17, 18, 100) in
  let s19 = wr(s18, 19, 117) in
  let s20 = wr(s19, 20, 112) in
  let s21 = wr(s20, 21, 108) in
  let s22 = wr(s21, 22, 105) in
  let s23 = wr(s22, 23, 99) in
  let s24 = wr(s23, 24, 97) in
  let s25 = wr(s24, 25, 116) in
  let s26 = wr(s25, 26, 101) in
  let s27 = wr(s26, 27, 32) in
  let s28 = wr(s27, 28, 123) in
  let s29 = wr(s28, 29, 10) in
  let s30 = wr(s29, 30, 125) in
  let s31 = wr(s30, 31, 10) in
  s31;
fn load_t28(s:ints) -> ints =
  let s0 = wr(s, 0, 101) in
  let s1 = wr(s0, 1, 120) in
  let s2 = wr(s1, 2, 101) in
  let s3 = wr(s2, 3, 99) in
  let s4 = wr(s3, 4, 32) in
  let s5 = wr(s4, 5, 123) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 125) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 101) in
  let s10 = wr(s9, 10, 120) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 99) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 123) in
  let s15 = wr(s14, 15, 10) in
  let s16 = wr(s15, 16, 125) in
  let s17 = wr(s16, 17, 10) in
  s17;
fn load_t29(s:ints) -> ints =
  let s0 = wr(s, 0, 119) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 105) in
  let s3 = wr(s2, 3, 116) in
  let s4 = wr(s3, 4, 32) in
  let s5 = wr(s4, 5, 61) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 34) in
  let s8 = wr(s7, 8, 49) in
  let s9 = wr(s8, 9, 115) in
  let s10 = wr(s9, 10, 58) in
  let s11 = wr(s10, 11, 50) in
  let s12 = wr(s11, 12, 115) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 10) in
  let s15 = wr(s14, 15, 119) in
  let s16 = wr(s15, 16, 97) in
  let s17 = wr(s16, 17, 105) in
  let s18 = wr(s17, 18, 116) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 61) in
  let s21 = wr(s20, 21, 32) in
  let s22 = wr(s21, 22, 34) in
  let s23 = wr(s22, 23, 51) in
  let s24 = wr(s23, 24, 115) in
  let s25 = wr(s24, 25, 58) in
  let s26 = wr(s25, 26, 52) in
  let s27 = wr(s26, 27, 115) in
  let s28 = wr(s27, 28, 34) in
  let s29 = wr(s28, 29, 10) in
  s29;
fn load_t30(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 103) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 118) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 108) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 61) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 105) in
  let s14 = wr(s13, 14, 110) in
  let s15 = wr(s14, 15, 102) in
  let s16 = wr(s15, 16, 111) in
  let s17 = wr(s16, 17, 34) in
  let s18 = wr(s17, 18, 10) in
  let s19 = wr(s18, 19, 108) in
  let s20 = wr(s19, 20, 111) in
  let s21 = wr(s20, 21, 103) in
  let s22 = wr(s21, 22, 95) in
  let s23 = wr(s22, 23, 108) in
  let s24 = wr(s23, 24, 101) in
  let s25 = wr(s24, 25, 118) in
  let s26 = wr(s25, 26, 101) in
  let s27 = wr(s26, 27, 108) in
  let s28 = wr(s27, 28, 32) in
  let s29 = wr(s28, 29, 61) in
  let s30 = wr(s29, 30, 32) in
  let s31 = wr(s30, 31, 34) in
  let s32 = wr(s31, 32, 100) in
  let s33 = wr(s32, 33, 101) in
  let s34 = wr(s33, 34, 98) in
  let s35 = wr(s34, 35, 117) in
  let s36 = wr(s35, 36, 103) in
  let s37 = wr(s36, 37, 34) in
  let s38 = wr(s37, 38, 10) in
  s38;
fn load_t31(s:ints) -> ints =
  let s0 = wr(s, 0, 112) in
  let s1 = wr(s0, 1, 105) in
  let s2 = wr(s1, 2, 100) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 102) in
  let s5 = wr(s4, 5, 105) in
  let s6 = wr(s5, 6, 108) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 61) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 47) in
  let s13 = wr(s12, 13, 97) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 10) in
  let s16 = wr(s15, 16, 112) in
  let s17 = wr(s16, 17, 105) in
  let s18 = wr(s17, 18, 100) in
  let s19 = wr(s18, 19, 95) in
  let s20 = wr(s19, 20, 102) in
  let s21 = wr(s20, 21, 105) in
  let s22 = wr(s21, 22, 108) in
  let s23 = wr(s22, 23, 101) in
  let s24 = wr(s23, 24, 32) in
  let s25 = wr(s24, 25, 61) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 34) in
  let s28 = wr(s27, 28, 47) in
  let s29 = wr(s28, 29, 98) in
  let s30 = wr(s29, 30, 34) in
  let s31 = wr(s30, 31, 10) in
  s31;
fn load_t32(s:ints) -> ints =
  let s0 = wr(s, 0, 114) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 108) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 100) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 115) in
  let s8 = wr(s7, 8, 105) in
  let s9 = wr(s8, 9, 103) in
  let s10 = wr(s9, 10, 110) in
  let s11 = wr(s10, 11, 97) in
  let s12 = wr(s11, 12, 108) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 61) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 83) in
  let s18 = wr(s17, 18, 73) in
  let s19 = wr(s18, 19, 71) in
  let s20 = wr(s19, 20, 72) in
  let s21 = wr(s20, 21, 85) in
  let s22 = wr(s21, 22, 80) in
  let s23 = wr(s22, 23, 34) in
  let s24 = wr(s23, 24, 10) in
  let s25 = wr(s24, 25, 114) in
  let s26 = wr(s25, 26, 101) in
  let s27 = wr(s26, 27, 108) in
  let s28 = wr(s27, 28, 111) in
  let s29 = wr(s28, 29, 97) in
  let s30 = wr(s29, 30, 100) in
  let s31 = wr(s30, 31, 95) in
  let s32 = wr(s31, 32, 115) in
  let s33 = wr(s32, 33, 105) in
  let s34 = wr(s33, 34, 103) in
  let s35 = wr(s34, 35, 110) in
  let s36 = wr(s35, 36, 97) in
  let s37 = wr(s36, 37, 108) in
  let s38 = wr(s37, 38, 32) in
  let s39 = wr(s38, 39, 61) in
  let s40 = wr(s39, 40, 32) in
  let s41 = wr(s40, 41, 34) in
  let s42 = wr(s41, 42, 83) in
  let s43 = wr(s42, 43, 73) in
  let s44 = wr(s43, 44, 71) in
  let s45 = wr(s44, 45, 85) in
  let s46 = wr(s45, 46, 83) in
  let s47 = wr(s46, 47, 82) in
  let s48 = wr(s47, 48, 49) in
  let s49 = wr(s48, 49, 34) in
  let s50 = wr(s49, 50, 10) in
  s50;
fn load_t33(s:ints) -> ints =
  let s0 = wr(s, 0, 107) in
  let s1 = wr(s0, 1, 105) in
  let s2 = wr(s1, 2, 108) in
  let s3 = wr(s2, 3, 108) in
  let s4 = wr(s3, 4, 95) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 105) in
  let s7 = wr(s6, 7, 103) in
  let s8 = wr(s7, 8, 110) in
  let s9 = wr(s8, 9, 97) in
  let s10 = wr(s9, 10, 108) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 61) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 83) in
  let s16 = wr(s15, 16, 73) in
  let s17 = wr(s16, 17, 71) in
  let s18 = wr(s17, 18, 84) in
  let s19 = wr(s18, 19, 69) in
  let s20 = wr(s19, 20, 82) in
  let s21 = wr(s20, 21, 77) in
  let s22 = wr(s21, 22, 34) in
  let s23 = wr(s22, 23, 10) in
  let s24 = wr(s23, 24, 107) in
  let s25 = wr(s24, 25, 105) in
  let s26 = wr(s25, 26, 108) in
  let s27 = wr(s26, 27, 108) in
  let s28 = wr(s27, 28, 95) in
  let s29 = wr(s28, 29, 115) in
  let s30 = wr(s29, 30, 105) in
  let s31 = wr(s30, 31, 103) in
  let s32 = wr(s31, 32, 110) in
  let s33 = wr(s32, 33, 97) in
  let s34 = wr(s33, 34, 108) in
  let s35 = wr(s34, 35, 32) in
  let s36 = wr(s35, 36, 61) in
  let s37 = wr(s36, 37, 32) in
  let s38 = wr(s37, 38, 34) in
  let s39 = wr(s38, 39, 83) in
  let s40 = wr(s39, 40, 73) in
  let s41 = wr(s40, 41, 71) in
  let s42 = wr(s41, 42, 73) in
  let s43 = wr(s42, 43, 78) in
  let s44 = wr(s43, 44, 84) in
  let s45 = wr(s44, 45, 34) in
  let s46 = wr(s45, 46, 10) in
  s46;
fn load_t34(s:ints) -> ints =
  let s0 = wr(s, 0, 109) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 120) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 115) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 97) in
  let s7 = wr(s6, 7, 108) in
  let s8 = wr(s7, 8, 101) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 61) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 49) in
  let s14 = wr(s13, 14, 109) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 10) in
  let s17 = wr(s16, 17, 109) in
  let s18 = wr(s17, 18, 97) in
  let s19 = wr(s18, 19, 120) in
  let s20 = wr(s19, 20, 95) in
  let s21 = wr(s20, 21, 115) in
  let s22 = wr(s21, 22, 116) in
  let s23 = wr(s22, 23, 97) in
  let s24 = wr(s23, 24, 108) in
  let s25 = wr(s24, 25, 101) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 61) in
  let s28 = wr(s27, 28, 32) in
  let s29 = wr(s28, 29, 34) in
  let s30 = wr(s29, 30, 50) in
  let s31 = wr(s30, 31, 109) in
  let s32 = wr(s31, 32, 34) in
  let s33 = wr(s32, 33, 10) in
  s33;
fn load_t35(s:ints) -> ints =
  let s0 = wr(s, 0, 101) in
  let s1 = wr(s0, 1, 114) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 111) in
  let s5 = wr(s4, 5, 110) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 102) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 105) in
  let s10 = wr(s9, 10, 108) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 100) in
  let s13 = wr(s12, 13, 95) in
  let s14 = wr(s13, 14, 108) in
  let s15 = wr(s14, 15, 111) in
  let s16 = wr(s15, 16, 111) in
  let s17 = wr(s16, 17, 107) in
  let s18 = wr(s17, 18, 117) in
  let s19 = wr(s18, 19, 112) in
  let s20 = wr(s19, 20, 32) in
  let s21 = wr(s20, 21, 61) in
  let s22 = wr(s21, 22, 32) in
  let s23 = wr(s22, 23, 116) in
  let s24 = wr(s23, 24, 114) in
  let s25 = wr(s24, 25, 117) in
  let s26 = wr(s25, 26, 101) in
  let s27 = wr(s26, 27, 10) in
  let s28 = wr(s27, 28, 101) in
  let s29 = wr(s28, 29, 114) in
  let s30 = wr(s29, 30, 114) in
  let s31 = wr(s30, 31, 95) in
  let s32 = wr(s31, 32, 111) in
  let s33 = wr(s32, 33, 110) in
  let s34 = wr(s33, 34, 95) in
  let s35 = wr(s34, 35, 102) in
  let s36 = wr(s35, 36, 97) in
  let s37 = wr(s36, 37, 105) in
  let s38 = wr(s37, 38, 108) in
  let s39 = wr(s38, 39, 101) in
  let s40 = wr(s39, 40, 100) in
  let s41 = wr(s40, 41, 95) in
  let s42 = wr(s41, 42, 108) in
  let s43 = wr(s42, 43, 111) in
  let s44 = wr(s43, 44, 111) in
  let s45 = wr(s44, 45, 107) in
  let s46 = wr(s45, 46, 117) in
  let s47 = wr(s46, 47, 112) in
  let s48 = wr(s47, 48, 32) in
  let s49 = wr(s48, 49, 61) in
  let s50 = wr(s49, 50, 32) in
  let s51 = wr(s50, 51, 102) in
  let s52 = wr(s51, 52, 97) in
  let s53 = wr(s52, 53, 108) in
  let s54 = wr(s53, 54, 115) in
  let s55 = wr(s54, 55, 101) in
  let s56 = wr(s55, 56, 10) in
  s56;
fn load_t36(s:ints) -> ints =
  let s0 = wr(s, 0, 99) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 115) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 108) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 97) in
  let s12 = wr(s11, 12, 100) in
  let s13 = wr(s12, 13, 100) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 101) in
  let s16 = wr(s15, 16, 115) in
  let s17 = wr(s16, 17, 115) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 61) in
  let s20 = wr(s19, 20, 32) in
  let s21 = wr(s20, 21, 34) in
  let s22 = wr(s21, 22, 97) in
  let s23 = wr(s22, 23, 34) in
  let s24 = wr(s23, 24, 10) in
  s24;
fn load_t37(s:ints) -> ints =
  let s0 = wr(s, 0, 99) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 115) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 108) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 125) in
  let s10 = wr(s9, 10, 10) in
  let s11 = wr(s10, 11, 125) in
  let s12 = wr(s11, 12, 10) in
  s12;
fn load_t38(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 103) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 118) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 108) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 61) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 105) in
  let s14 = wr(s13, 14, 110) in
  let s15 = wr(s14, 15, 102) in
  let s16 = wr(s15, 16, 111) in
  let s17 = wr(s16, 17, 34) in
  let s18 = wr(s17, 18, 13) in
  s18;
fn load_t39(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 103) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 118) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 108) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 61) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 105) in
  let s14 = wr(s13, 14, 110) in
  let s15 = wr(s14, 15, 1) in
  let s16 = wr(s15, 16, 102) in
  let s17 = wr(s16, 17, 111) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 10) in
  s19;
fn load_t40(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 103) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 118) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 108) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 61) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 105) in
  let s14 = wr(s13, 14, 110) in
  let s15 = wr(s14, 15, 127) in
  let s16 = wr(s15, 16, 102) in
  let s17 = wr(s16, 17, 111) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 10) in
  s19;
fn load_t41(s:ints) -> ints =
  let s0 = wr(s, 0, 112) in
  let s1 = wr(s0, 1, 105) in
  let s2 = wr(s1, 2, 100) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 102) in
  let s5 = wr(s4, 5, 105) in
  let s6 = wr(s5, 6, 108) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 61) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 47) in
  let s13 = wr(s12, 13, 116) in
  let s14 = wr(s13, 14, 109) in
  let s15 = wr(s14, 15, 112) in
  let s16 = wr(s15, 16, 47) in
  let s17 = wr(s16, 17, 99) in
  let s18 = wr(s17, 18, 116) in
  let s19 = wr(s18, 19, 10) in
  s19;
fn load_t42(s:ints) -> ints =
  let s0 = wr(s, 0, 99) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 115) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 108) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 61) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 49) in
  let s10 = wr(s9, 10, 10) in
  s10;
fn load_t43(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 103) in
  let s3 = wr(s2, 3, 95) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 118) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 108) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 123) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 125) in
  let s13 = wr(s12, 13, 10) in
  s13;

fn test_0(s:ints) -> ints =
  let l0 = load_t0(s) in
  let v0 = verify_buf(l0, 6) in
  record_test(v0, 0, 1);
fn test_1(s:ints) -> ints =
  let l0 = load_t1(s) in
  let v0 = verify_buf(l0, 44) in
  record_test(v0, 1, 1);
fn test_2(s:ints) -> ints =
  let l0 = load_t2(s) in
  let v0 = verify_buf(l0, 46) in
  record_test(v0, 2, 1);
fn test_3(s:ints) -> ints =
  let l0 = load_t3(s) in
  let v0 = verify_buf(l0, 19) in
  record_test(v0, 3, 1);
fn test_4(s:ints) -> ints =
  let l0 = load_t4(s) in
  let v0 = verify_buf(l0, 29) in
  record_test(v0, 4, 1);
fn test_5(s:ints) -> ints =
  let l0 = load_t5(s) in
  let v0 = verify_buf(l0, 25) in
  record_test(v0, 5, 1);
fn test_6(s:ints) -> ints =
  let l0 = load_t6(s) in
  let v0 = verify_buf(l0, 24) in
  record_test(v0, 6, 1);
fn test_7(s:ints) -> ints =
  let l0 = load_t7(s) in
  let v0 = verify_buf(l0, 18) in
  record_test(v0, 7, 1);
fn test_8(s:ints) -> ints =
  let l0 = load_t8(s) in
  let v0 = verify_buf(l0, 28) in
  record_test(v0, 8, 1);
fn test_9(s:ints) -> ints =
  let l0 = load_t9(s) in
  let v0 = verify_buf(l0, 40) in
  record_test(v0, 9, 1);
fn test_10(s:ints) -> ints =
  let l0 = load_t10(s) in
  let v0 = verify_buf(l0, 47) in
  record_test(v0, 10, 1);
fn test_11(s:ints) -> ints =
  let l0 = load_t11(s) in
  let v0 = verify_buf(l0, 50) in
  record_test(v0, 11, 1);
fn test_12(s:ints) -> ints =
  let l0 = load_t12(s) in
  let v0 = verify_buf(l0, 55) in
  record_test(v0, 12, 1);
fn test_13(s:ints) -> ints =
  let l0 = load_t13(s) in
  let v0 = verify_buf(l0, 39) in
  record_test(v0, 13, 1);
fn test_14(s:ints) -> ints =
  let l0 = load_t14(s) in
  let v0 = verify_buf(l0, 36) in
  record_test(v0, 14, 1);
fn test_15(s:ints) -> ints =
  let l0 = load_t15(s) in
  let v0 = verify_buf(l0, 16) in
  record_test(v0, 15, 1);
fn test_16(s:ints) -> ints =
  let l0 = load_t16(s) in
  let v0 = verify_buf(l0, 64) in
  record_test(v0, 16, 1);
fn test_17(s:ints) -> ints =
  let l0 = load_t17(s) in
  let v0 = verify_buf(l0, 58) in
  record_test(v0, 17, 1);
fn test_18(s:ints) -> ints =
  let l0 = load_t18(s) in
  let v0 = verify_buf(l0, 41) in
  record_test(v0, 18, 1);
fn test_19(s:ints) -> ints =
  let l0 = load_t19(s) in
  let v0 = verify_buf(l0, 63) in
  record_test(v0, 19, 1);
fn test_20(s:ints) -> ints =
  let l0 = load_t20(s) in
  let v0 = verify_buf(l0, 27) in
  record_test(v0, 20, 1);
fn test_21(s:ints) -> ints =
  let l0 = load_t21(s) in
  let v0 = verify_buf(l0, 372) in
  record_test(v0, 21, 1);
fn test_22(s:ints) -> ints =
  let l0 = load_t22(s) in
  let v0 = verify_buf(l0, 12) in
  record_test(v0, 22, 0);
fn test_23(s:ints) -> ints =
  let l0 = load_t23(s) in
  let v0 = verify_buf(l0, 10) in
  record_test(v0, 23, 0);
fn test_24(s:ints) -> ints =
  let l0 = load_t24(s) in
  let v0 = verify_buf(l0, 22) in
  record_test(v0, 24, 0);
fn test_25(s:ints) -> ints =
  let l0 = load_t25(s) in
  let v0 = verify_buf(l0, 20) in
  record_test(v0, 25, 0);
fn test_26(s:ints) -> ints =
  let l0 = load_t26(s) in
  let v0 = verify_buf(l0, 22) in
  record_test(v0, 26, 0);
fn test_27(s:ints) -> ints =
  let l0 = load_t27(s) in
  let v0 = verify_buf(l0, 32) in
  record_test(v0, 27, 0);
fn test_28(s:ints) -> ints =
  let l0 = load_t28(s) in
  let v0 = verify_buf(l0, 18) in
  record_test(v0, 28, 0);
fn test_29(s:ints) -> ints =
  let l0 = load_t29(s) in
  let v0 = verify_buf(l0, 30) in
  record_test(v0, 29, 0);
fn test_30(s:ints) -> ints =
  let l0 = load_t30(s) in
  let v0 = verify_buf(l0, 39) in
  record_test(v0, 30, 0);
fn test_31(s:ints) -> ints =
  let l0 = load_t31(s) in
  let v0 = verify_buf(l0, 32) in
  record_test(v0, 31, 0);
fn test_32(s:ints) -> ints =
  let l0 = load_t32(s) in
  let v0 = verify_buf(l0, 51) in
  record_test(v0, 32, 0);
fn test_33(s:ints) -> ints =
  let l0 = load_t33(s) in
  let v0 = verify_buf(l0, 47) in
  record_test(v0, 33, 0);
fn test_34(s:ints) -> ints =
  let l0 = load_t34(s) in
  let v0 = verify_buf(l0, 34) in
  record_test(v0, 34, 0);
fn test_35(s:ints) -> ints =
  let l0 = load_t35(s) in
  let v0 = verify_buf(l0, 57) in
  record_test(v0, 35, 0);
fn test_36(s:ints) -> ints =
  let l0 = load_t36(s) in
  let v0 = verify_buf(l0, 25) in
  record_test(v0, 36, 0);
fn test_37(s:ints) -> ints =
  let l0 = load_t37(s) in
  let v0 = verify_buf(l0, 13) in
  record_test(v0, 37, 0);
fn test_38(s:ints) -> ints =
  let l0 = load_t38(s) in
  let v0 = verify_buf(l0, 19) in
  record_test(v0, 38, 0);
fn test_39(s:ints) -> ints =
  let l0 = load_t39(s) in
  let v0 = verify_buf(l0, 20) in
  record_test(v0, 39, 0);
fn test_40(s:ints) -> ints =
  let l0 = load_t40(s) in
  let v0 = verify_buf(l0, 20) in
  record_test(v0, 40, 0);
fn test_41(s:ints) -> ints =
  let l0 = load_t41(s) in
  let v0 = verify_buf(l0, 20) in
  record_test(v0, 41, 0);
fn test_42(s:ints) -> ints =
  let l0 = load_t42(s) in
  let v0 = verify_buf(l0, 11) in
  record_test(v0, 42, 0);
fn test_43(s:ints) -> ints =
  let l0 = load_t43(s) in
  let v0 = verify_buf(l0, 14) in
  record_test(v0, 43, 0);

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
  let h7 = wr(h6, 7943, 1129598288) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  wr(r3, 7936, passed == 44 ? 1 : 0);
