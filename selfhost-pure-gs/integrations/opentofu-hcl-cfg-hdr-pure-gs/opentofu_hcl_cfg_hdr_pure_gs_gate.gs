// Standalone pure-GS zero-libc OpenTofu (.tofu) HCL2 config validator
// Subsystem: selfhost-pure-gs/integrations/opentofu-hcl-cfg-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..1023     input bytes
//   1024..1034  parser state scalars
//   7936..7943  output header (pass_all, passed, total, 999, 1, 1, 1, 0x544F4655)
//   7944..7987  per-test pass flags (44 tests)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || b == 95) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn match_blk(s:ints, ks:int, kl:int) -> int =
  let c0 = rd(s, ks) in
  let c1 = kl > 1 ? rd(s, ks + 1) : 0 in
  let c2 = kl > 2 ? rd(s, ks + 2) : 0 in
  let c3 = kl > 3 ? rd(s, ks + 3) : 0 in
  let c4 = kl > 4 ? rd(s, ks + 4) : 0 in
  let c5 = kl > 5 ? rd(s, ks + 5) : 0 in
  let c6 = kl > 6 ? rd(s, ks + 6) : 0 in
  let c7 = kl > 7 ? rd(s, ks + 7) : 0 in
  let c8 = kl > 8 ? rd(s, ks + 8) : 0 in
  (kl == 9 && c0 == 116 && c1 == 101 && c2 == 114 && c3 == 114 && c4 == 97 && c5 == 102 && c6 == 111 && c7 == 114 && c8 == 109) ? 0 :
  (kl == 8 && c0 == 112 && c1 == 114 && c2 == 111 && c3 == 118 && c4 == 105 && c5 == 100 && c6 == 101 && c7 == 114) ? 1 :
  (kl == 8 && c0 == 114 && c1 == 101 && c2 == 115 && c3 == 111 && c4 == 117 && c5 == 114 && c6 == 99 && c7 == 101) ? 2 :
  (kl == 4 && c0 == 100 && c1 == 97 && c2 == 116 && c3 == 97) ? 3 :
  (kl == 8 && c0 == 118 && c1 == 97 && c2 == 114 && c3 == 105 && c4 == 97 && c5 == 98 && c6 == 108 && c7 == 101) ? 4 :
  (kl == 6 && c0 == 111 && c1 == 117 && c2 == 116 && c3 == 112 && c4 == 117 && c5 == 116) ? 5 :
  (kl == 6 && c0 == 108 && c1 == 111 && c2 == 99 && c3 == 97 && c4 == 108 && c5 == 115) ? 6 :
  (kl == 6 && c0 == 109 && c1 == 111 && c2 == 100 && c3 == 117 && c4 == 108 && c5 == 101) ? 7 :
  (kl == 5 && c0 == 109 && c1 == 111 && c2 == 118 && c3 == 101 && c4 == 100) ? 8 :
  (kl == 6 && c0 == 105 && c1 == 109 && c2 == 112 && c3 == 111 && c4 == 114 && c5 == 116) ? 9 :
  (kl == 7 && c0 == 114 && c1 == 101 && c2 == 109 && c3 == 111 && c4 == 118 && c5 == 101 && c6 == 100) ? 10 :
  (kl == 5 && c0 == 99 && c1 == 104 && c2 == 101 && c3 == 99 && c4 == 107) ? 11 :
  -1;

fn lbl_need(bid:int) -> int =
  bid == 0 ? 0 :
  bid == 1 ? 1 :
  bid == 2 ? 2 :
  bid == 3 ? 2 :
  bid == 4 ? 1 :
  bid == 5 ? 1 :
  bid == 6 ? 0 :
  bid == 7 ? 1 :
  bid == 8 ? 0 :
  bid == 9 ? 0 :
  bid == 10 ? 0 :
  bid == 11 ? 1 :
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

fn open_block_chk(s:ints) -> ints =
  let need = rd(s, 1030) in
  let got = rd(s, 1032) in
  let d = rd(s, 1026) in
  got != need ? set_err(s, 21) :
  wr(wr(s, 1026, d + 1), 1024, 5);

fn start_label(s:ints, i:int) -> ints =
  let s1 = wr(s, 1029, i + 1) in
  wr(s1, 1024, 3);

fn step_s2(s:ints, b:int, i:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 34 ? start_label(s, i) :
  b == 123 ? open_block_chk(s) :
  set_err(s, 22);

fn step_s1_end(s:ints, b:int, i:int) -> ints =
  let ks = rd(s, 1028) in
  let kl = i - ks in
  let bid = kl <= 0 ? -2 : match_blk(s, ks, kl) in
  let need = bid >= 0 ? lbl_need(bid) : -1 in
  kl <= 0 ? set_err(s, 10) :
  bid < 0 ? set_err(s, 11) :
  let s1 = wr(s, 1030, need) in
  let s2 = wr(s1, 1032, 0) in
  let s3 = wr(s2, 1024, 2) in
  step_s2(s3, b, i);

fn step_s1(s:ints, b:int, i:int) -> ints =
  is_id(b) == 1 ? s : step_s1_end(s, b, i);

fn finish_label(s:ints, i:int) -> ints =
  let ls = rd(s, 1029) in
  let ll = i - ls in
  let got = rd(s, 1032) in
  ll <= 0 ? set_err(s, 30) :
  wr(wr(s, 1032, got + 1), 1024, 2);

fn step_s3(s:ints, b:int, i:int) -> ints =
  b == 10 ? set_err(s, 31) :
  b == 34 ? finish_label(s, i) : s;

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
  st == 2 ? step_s2(s, b, i) :
  st == 3 ? step_s3(s, b, i) :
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
  wr(s9, 1034, 0);

fn verify_eof(s:ints) -> ints =
  let err = rd(s, 1025) in
  let st = rd(s, 1024) in
  let d = rd(s, 1026) in
  let pcr = rd(s, 1031) in
  err != 0 ? s :
  pcr == 1 ? set_err(s, 92) :
  (st == 3 || st == 7 || st == 8) ? set_err(s, 93) :
  d != 0 ? set_err(s, 94) :
  (st == 1 || st == 2 || st == 9) ? set_err(s, 95) :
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
  let s2 = wr(s1, 2, 111) in
  let s3 = wr(s2, 3, 112) in
  let s4 = wr(s3, 4, 101) in
  let s5 = wr(s4, 5, 110) in
  let s6 = wr(s5, 6, 116) in
  let s7 = wr(s6, 7, 111) in
  let s8 = wr(s7, 8, 102) in
  let s9 = wr(s8, 9, 117) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 99) in
  let s12 = wr(s11, 12, 111) in
  let s13 = wr(s12, 13, 110) in
  let s14 = wr(s13, 14, 102) in
  let s15 = wr(s14, 15, 105) in
  let s16 = wr(s15, 16, 103) in
  let s17 = wr(s16, 17, 10) in
  let s18 = wr(s17, 18, 108) in
  let s19 = wr(s18, 19, 111) in
  let s20 = wr(s19, 20, 99) in
  let s21 = wr(s20, 21, 97) in
  let s22 = wr(s21, 22, 108) in
  let s23 = wr(s22, 23, 115) in
  let s24 = wr(s23, 24, 32) in
  let s25 = wr(s24, 25, 123) in
  let s26 = wr(s25, 26, 10) in
  let s27 = wr(s26, 27, 32) in
  let s28 = wr(s27, 28, 32) in
  let s29 = wr(s28, 29, 97) in
  let s30 = wr(s29, 30, 32) in
  let s31 = wr(s30, 31, 61) in
  let s32 = wr(s31, 32, 32) in
  let s33 = wr(s32, 33, 49) in
  let s34 = wr(s33, 34, 10) in
  let s35 = wr(s34, 35, 125) in
  let s36 = wr(s35, 36, 10) in
  s36;
fn load_t2(s:ints) -> ints =
  let s0 = wr(s, 0, 47) in
  let s1 = wr(s0, 1, 47) in
  let s2 = wr(s1, 2, 32) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 112) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 110) in
  let s7 = wr(s6, 7, 116) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 102) in
  let s10 = wr(s9, 10, 117) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 99) in
  let s13 = wr(s12, 13, 111) in
  let s14 = wr(s13, 14, 110) in
  let s15 = wr(s14, 15, 102) in
  let s16 = wr(s15, 16, 105) in
  let s17 = wr(s16, 17, 103) in
  let s18 = wr(s17, 18, 10) in
  let s19 = wr(s18, 19, 108) in
  let s20 = wr(s19, 20, 111) in
  let s21 = wr(s20, 21, 99) in
  let s22 = wr(s21, 22, 97) in
  let s23 = wr(s22, 23, 108) in
  let s24 = wr(s23, 24, 115) in
  let s25 = wr(s24, 25, 32) in
  let s26 = wr(s25, 26, 123) in
  let s27 = wr(s26, 27, 10) in
  let s28 = wr(s27, 28, 32) in
  let s29 = wr(s28, 29, 32) in
  let s30 = wr(s29, 30, 97) in
  let s31 = wr(s30, 31, 32) in
  let s32 = wr(s31, 32, 61) in
  let s33 = wr(s32, 33, 32) in
  let s34 = wr(s33, 34, 49) in
  let s35 = wr(s34, 35, 10) in
  let s36 = wr(s35, 36, 125) in
  let s37 = wr(s36, 37, 10) in
  s37;
fn load_t3(s:ints) -> ints =
  let s0 = wr(s, 0, 116) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 114) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 102) in
  let s6 = wr(s5, 6, 111) in
  let s7 = wr(s6, 7, 114) in
  let s8 = wr(s7, 8, 109) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 123) in
  let s11 = wr(s10, 11, 10) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 101) in
  let s16 = wr(s15, 16, 113) in
  let s17 = wr(s16, 17, 117) in
  let s18 = wr(s17, 18, 105) in
  let s19 = wr(s18, 19, 114) in
  let s20 = wr(s19, 20, 101) in
  let s21 = wr(s20, 21, 100) in
  let s22 = wr(s21, 22, 95) in
  let s23 = wr(s22, 23, 118) in
  let s24 = wr(s23, 24, 101) in
  let s25 = wr(s24, 25, 114) in
  let s26 = wr(s25, 26, 115) in
  let s27 = wr(s26, 27, 105) in
  let s28 = wr(s27, 28, 111) in
  let s29 = wr(s28, 29, 110) in
  let s30 = wr(s29, 30, 32) in
  let s31 = wr(s30, 31, 61) in
  let s32 = wr(s31, 32, 32) in
  let s33 = wr(s32, 33, 34) in
  let s34 = wr(s33, 34, 62) in
  let s35 = wr(s34, 35, 61) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 49) in
  let s38 = wr(s37, 38, 46) in
  let s39 = wr(s38, 39, 54) in
  let s40 = wr(s39, 40, 46) in
  let s41 = wr(s40, 41, 48) in
  let s42 = wr(s41, 42, 34) in
  let s43 = wr(s42, 43, 10) in
  let s44 = wr(s43, 44, 125) in
  let s45 = wr(s44, 45, 10) in
  s45;
fn load_t4(s:ints) -> ints =
  let s0 = wr(s, 0, 112) in
  let s1 = wr(s0, 1, 114) in
  let s2 = wr(s1, 2, 111) in
  let s3 = wr(s2, 3, 118) in
  let s4 = wr(s3, 4, 105) in
  let s5 = wr(s4, 5, 100) in
  let s6 = wr(s5, 6, 101) in
  let s7 = wr(s6, 7, 114) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 119) in
  let s12 = wr(s11, 12, 115) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 123) in
  let s16 = wr(s15, 16, 10) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 114) in
  let s20 = wr(s19, 20, 101) in
  let s21 = wr(s20, 21, 103) in
  let s22 = wr(s21, 22, 105) in
  let s23 = wr(s22, 23, 111) in
  let s24 = wr(s23, 24, 110) in
  let s25 = wr(s24, 25, 32) in
  let s26 = wr(s25, 26, 61) in
  let s27 = wr(s26, 27, 32) in
  let s28 = wr(s27, 28, 34) in
  let s29 = wr(s28, 29, 101) in
  let s30 = wr(s29, 30, 117) in
  let s31 = wr(s30, 31, 45) in
  let s32 = wr(s31, 32, 99) in
  let s33 = wr(s32, 33, 101) in
  let s34 = wr(s33, 34, 110) in
  let s35 = wr(s34, 35, 116) in
  let s36 = wr(s35, 36, 114) in
  let s37 = wr(s36, 37, 97) in
  let s38 = wr(s37, 38, 108) in
  let s39 = wr(s38, 39, 45) in
  let s40 = wr(s39, 40, 49) in
  let s41 = wr(s40, 41, 34) in
  let s42 = wr(s41, 42, 10) in
  let s43 = wr(s42, 43, 125) in
  let s44 = wr(s43, 44, 10) in
  s44;
fn load_t5(s:ints) -> ints =
  let s0 = wr(s, 0, 114) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 115) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 114) in
  let s6 = wr(s5, 6, 99) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 110) in
  let s11 = wr(s10, 11, 117) in
  let s12 = wr(s11, 12, 108) in
  let s13 = wr(s12, 13, 108) in
  let s14 = wr(s13, 14, 95) in
  let s15 = wr(s14, 15, 114) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 115) in
  let s18 = wr(s17, 18, 111) in
  let s19 = wr(s18, 19, 117) in
  let s20 = wr(s19, 20, 114) in
  let s21 = wr(s20, 21, 99) in
  let s22 = wr(s21, 22, 101) in
  let s23 = wr(s22, 23, 34) in
  let s24 = wr(s23, 24, 32) in
  let s25 = wr(s24, 25, 34) in
  let s26 = wr(s25, 26, 116) in
  let s27 = wr(s26, 27, 104) in
  let s28 = wr(s27, 28, 105) in
  let s29 = wr(s28, 29, 115) in
  let s30 = wr(s29, 30, 34) in
  let s31 = wr(s30, 31, 32) in
  let s32 = wr(s31, 32, 123) in
  let s33 = wr(s32, 33, 10) in
  let s34 = wr(s33, 34, 125) in
  let s35 = wr(s34, 35, 10) in
  s35;
fn load_t6(s:ints) -> ints =
  let s0 = wr(s, 0, 100) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 116) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 32) in
  let s5 = wr(s4, 5, 34) in
  let s6 = wr(s5, 6, 97) in
  let s7 = wr(s6, 7, 119) in
  let s8 = wr(s7, 8, 115) in
  let s9 = wr(s8, 9, 95) in
  let s10 = wr(s9, 10, 99) in
  let s11 = wr(s10, 11, 97) in
  let s12 = wr(s11, 12, 108) in
  let s13 = wr(s12, 13, 108) in
  let s14 = wr(s13, 14, 101) in
  let s15 = wr(s14, 15, 114) in
  let s16 = wr(s15, 16, 95) in
  let s17 = wr(s16, 17, 105) in
  let s18 = wr(s17, 18, 100) in
  let s19 = wr(s18, 19, 101) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 116) in
  let s22 = wr(s21, 22, 105) in
  let s23 = wr(s22, 23, 116) in
  let s24 = wr(s23, 24, 121) in
  let s25 = wr(s24, 25, 34) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 34) in
  let s28 = wr(s27, 28, 99) in
  let s29 = wr(s28, 29, 117) in
  let s30 = wr(s29, 30, 114) in
  let s31 = wr(s30, 31, 34) in
  let s32 = wr(s31, 32, 32) in
  let s33 = wr(s32, 33, 123) in
  let s34 = wr(s33, 34, 10) in
  let s35 = wr(s34, 35, 125) in
  let s36 = wr(s35, 36, 10) in
  s36;
fn load_t7(s:ints) -> ints =
  let s0 = wr(s, 0, 118) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 105) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 98) in
  let s6 = wr(s5, 6, 108) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 110) in
  let s12 = wr(s11, 12, 118) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 123) in
  let s16 = wr(s15, 16, 10) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 116) in
  let s20 = wr(s19, 20, 121) in
  let s21 = wr(s20, 21, 112) in
  let s22 = wr(s21, 22, 101) in
  let s23 = wr(s22, 23, 32) in
  let s24 = wr(s23, 24, 61) in
  let s25 = wr(s24, 25, 32) in
  let s26 = wr(s25, 26, 115) in
  let s27 = wr(s26, 27, 116) in
  let s28 = wr(s27, 28, 114) in
  let s29 = wr(s28, 29, 105) in
  let s30 = wr(s29, 30, 110) in
  let s31 = wr(s30, 31, 103) in
  let s32 = wr(s31, 32, 10) in
  let s33 = wr(s32, 33, 125) in
  let s34 = wr(s33, 34, 10) in
  s34;
fn load_t8(s:ints) -> ints =
  let s0 = wr(s, 0, 111) in
  let s1 = wr(s0, 1, 117) in
  let s2 = wr(s1, 2, 116) in
  let s3 = wr(s2, 3, 112) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 34) in
  let s8 = wr(s7, 8, 105) in
  let s9 = wr(s8, 9, 100) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 123) in
  let s13 = wr(s12, 13, 10) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 118) in
  let s17 = wr(s16, 17, 97) in
  let s18 = wr(s17, 18, 108) in
  let s19 = wr(s18, 19, 117) in
  let s20 = wr(s19, 20, 101) in
  let s21 = wr(s20, 21, 32) in
  let s22 = wr(s21, 22, 61) in
  let s23 = wr(s22, 23, 32) in
  let s24 = wr(s23, 24, 34) in
  let s25 = wr(s24, 25, 111) in
  let s26 = wr(s25, 26, 107) in
  let s27 = wr(s26, 27, 34) in
  let s28 = wr(s27, 28, 10) in
  let s29 = wr(s28, 29, 125) in
  let s30 = wr(s29, 30, 10) in
  s30;
fn load_t9(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 110) in
  let s12 = wr(s11, 12, 97) in
  let s13 = wr(s12, 13, 109) in
  let s14 = wr(s13, 14, 101) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 61) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 116) in
  let s20 = wr(s19, 20, 111) in
  let s21 = wr(s20, 21, 102) in
  let s22 = wr(s21, 22, 117) in
  let s23 = wr(s22, 23, 34) in
  let s24 = wr(s23, 24, 10) in
  let s25 = wr(s24, 25, 125) in
  let s26 = wr(s25, 26, 10) in
  s26;
fn load_t10(s:ints) -> ints =
  let s0 = wr(s, 0, 109) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 100) in
  let s3 = wr(s2, 3, 117) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 34) in
  let s8 = wr(s7, 8, 118) in
  let s9 = wr(s8, 9, 112) in
  let s10 = wr(s9, 10, 99) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 123) in
  let s14 = wr(s13, 14, 10) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 115) in
  let s18 = wr(s17, 18, 111) in
  let s19 = wr(s18, 19, 117) in
  let s20 = wr(s19, 20, 114) in
  let s21 = wr(s20, 21, 99) in
  let s22 = wr(s21, 22, 101) in
  let s23 = wr(s22, 23, 32) in
  let s24 = wr(s23, 24, 61) in
  let s25 = wr(s24, 25, 32) in
  let s26 = wr(s25, 26, 34) in
  let s27 = wr(s26, 27, 46) in
  let s28 = wr(s27, 28, 47) in
  let s29 = wr(s28, 29, 118) in
  let s30 = wr(s29, 30, 112) in
  let s31 = wr(s30, 31, 99) in
  let s32 = wr(s31, 32, 34) in
  let s33 = wr(s32, 33, 10) in
  let s34 = wr(s33, 34, 125) in
  let s35 = wr(s34, 35, 10) in
  s35;
fn load_t11(s:ints) -> ints =
  let s0 = wr(s, 0, 109) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 118) in
  let s3 = wr(s2, 3, 101) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 123) in
  let s7 = wr(s6, 7, 10) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 102) in
  let s11 = wr(s10, 11, 114) in
  let s12 = wr(s11, 12, 111) in
  let s13 = wr(s12, 13, 109) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 61) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 97) in
  let s18 = wr(s17, 18, 119) in
  let s19 = wr(s18, 19, 115) in
  let s20 = wr(s19, 20, 95) in
  let s21 = wr(s20, 21, 105) in
  let s22 = wr(s21, 22, 110) in
  let s23 = wr(s22, 23, 115) in
  let s24 = wr(s23, 24, 116) in
  let s25 = wr(s24, 25, 97) in
  let s26 = wr(s25, 26, 110) in
  let s27 = wr(s26, 27, 99) in
  let s28 = wr(s27, 28, 101) in
  let s29 = wr(s28, 29, 46) in
  let s30 = wr(s29, 30, 97) in
  let s31 = wr(s30, 31, 10) in
  let s32 = wr(s31, 32, 32) in
  let s33 = wr(s32, 33, 32) in
  let s34 = wr(s33, 34, 116) in
  let s35 = wr(s34, 35, 111) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 61) in
  let s38 = wr(s37, 38, 32) in
  let s39 = wr(s38, 39, 97) in
  let s40 = wr(s39, 40, 119) in
  let s41 = wr(s40, 41, 115) in
  let s42 = wr(s41, 42, 95) in
  let s43 = wr(s42, 43, 105) in
  let s44 = wr(s43, 44, 110) in
  let s45 = wr(s44, 45, 115) in
  let s46 = wr(s45, 46, 116) in
  let s47 = wr(s46, 47, 97) in
  let s48 = wr(s47, 48, 110) in
  let s49 = wr(s48, 49, 99) in
  let s50 = wr(s49, 50, 101) in
  let s51 = wr(s50, 51, 46) in
  let s52 = wr(s51, 52, 98) in
  let s53 = wr(s52, 53, 10) in
  let s54 = wr(s53, 54, 125) in
  let s55 = wr(s54, 55, 10) in
  s55;
fn load_t12(s:ints) -> ints =
  let s0 = wr(s, 0, 105) in
  let s1 = wr(s0, 1, 109) in
  let s2 = wr(s1, 2, 112) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 114) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 116) in
  let s12 = wr(s11, 12, 111) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 61) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 97) in
  let s17 = wr(s16, 17, 119) in
  let s18 = wr(s17, 18, 115) in
  let s19 = wr(s18, 19, 95) in
  let s20 = wr(s19, 20, 115) in
  let s21 = wr(s20, 21, 51) in
  let s22 = wr(s21, 22, 95) in
  let s23 = wr(s22, 23, 98) in
  let s24 = wr(s23, 24, 117) in
  let s25 = wr(s24, 25, 99) in
  let s26 = wr(s25, 26, 107) in
  let s27 = wr(s26, 27, 101) in
  let s28 = wr(s27, 28, 116) in
  let s29 = wr(s28, 29, 46) in
  let s30 = wr(s29, 30, 98) in
  let s31 = wr(s30, 31, 10) in
  let s32 = wr(s31, 32, 32) in
  let s33 = wr(s32, 33, 32) in
  let s34 = wr(s33, 34, 105) in
  let s35 = wr(s34, 35, 100) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 61) in
  let s38 = wr(s37, 38, 32) in
  let s39 = wr(s38, 39, 34) in
  let s40 = wr(s39, 40, 109) in
  let s41 = wr(s40, 41, 121) in
  let s42 = wr(s41, 42, 45) in
  let s43 = wr(s42, 43, 98) in
  let s44 = wr(s43, 44, 117) in
  let s45 = wr(s44, 45, 99) in
  let s46 = wr(s45, 46, 107) in
  let s47 = wr(s46, 47, 101) in
  let s48 = wr(s47, 48, 116) in
  let s49 = wr(s48, 49, 34) in
  let s50 = wr(s49, 50, 10) in
  let s51 = wr(s50, 51, 125) in
  let s52 = wr(s51, 52, 10) in
  s52;
fn load_t13(s:ints) -> ints =
  let s0 = wr(s, 0, 114) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 109) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 118) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 100) in
  let s7 = wr(s6, 7, 32) in
  let s8 = wr(s7, 8, 123) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 102) in
  let s13 = wr(s12, 13, 114) in
  let s14 = wr(s13, 14, 111) in
  let s15 = wr(s14, 15, 109) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 61) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 97) in
  let s20 = wr(s19, 20, 119) in
  let s21 = wr(s20, 21, 115) in
  let s22 = wr(s21, 22, 95) in
  let s23 = wr(s22, 23, 105) in
  let s24 = wr(s23, 24, 110) in
  let s25 = wr(s24, 25, 115) in
  let s26 = wr(s25, 26, 116) in
  let s27 = wr(s26, 27, 97) in
  let s28 = wr(s27, 28, 110) in
  let s29 = wr(s28, 29, 99) in
  let s30 = wr(s29, 30, 101) in
  let s31 = wr(s30, 31, 46) in
  let s32 = wr(s31, 32, 111) in
  let s33 = wr(s32, 33, 108) in
  let s34 = wr(s33, 34, 100) in
  let s35 = wr(s34, 35, 10) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 32) in
  let s38 = wr(s37, 38, 108) in
  let s39 = wr(s38, 39, 105) in
  let s40 = wr(s39, 40, 102) in
  let s41 = wr(s40, 41, 101) in
  let s42 = wr(s41, 42, 99) in
  let s43 = wr(s42, 43, 121) in
  let s44 = wr(s43, 44, 99) in
  let s45 = wr(s44, 45, 108) in
  let s46 = wr(s45, 46, 101) in
  let s47 = wr(s46, 47, 32) in
  let s48 = wr(s47, 48, 123) in
  let s49 = wr(s48, 49, 10) in
  let s50 = wr(s49, 50, 32) in
  let s51 = wr(s50, 51, 32) in
  let s52 = wr(s51, 52, 32) in
  let s53 = wr(s52, 53, 32) in
  let s54 = wr(s53, 54, 100) in
  let s55 = wr(s54, 55, 101) in
  let s56 = wr(s55, 56, 115) in
  let s57 = wr(s56, 57, 116) in
  let s58 = wr(s57, 58, 114) in
  let s59 = wr(s58, 59, 111) in
  let s60 = wr(s59, 60, 121) in
  let s61 = wr(s60, 61, 32) in
  let s62 = wr(s61, 62, 61) in
  let s63 = wr(s62, 63, 32) in
  let s64 = wr(s63, 64, 102) in
  let s65 = wr(s64, 65, 97) in
  let s66 = wr(s65, 66, 108) in
  let s67 = wr(s66, 67, 115) in
  let s68 = wr(s67, 68, 101) in
  let s69 = wr(s68, 69, 10) in
  let s70 = wr(s69, 70, 32) in
  let s71 = wr(s70, 71, 32) in
  let s72 = wr(s71, 72, 125) in
  let s73 = wr(s72, 73, 10) in
  let s74 = wr(s73, 74, 125) in
  let s75 = wr(s74, 75, 10) in
  s75;
fn load_t14(s:ints) -> ints =
  let s0 = wr(s, 0, 99) in
  let s1 = wr(s0, 1, 104) in
  let s2 = wr(s1, 2, 101) in
  let s3 = wr(s2, 3, 99) in
  let s4 = wr(s3, 4, 107) in
  let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 34) in
  let s7 = wr(s6, 7, 104) in
  let s8 = wr(s7, 8, 101) in
  let s9 = wr(s8, 9, 97) in
  let s10 = wr(s9, 10, 108) in
  let s11 = wr(s10, 11, 116) in
  let s12 = wr(s11, 12, 104) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 123) in
  let s16 = wr(s15, 16, 10) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 97) in
  let s20 = wr(s19, 20, 115) in
  let s21 = wr(s20, 21, 115) in
  let s22 = wr(s21, 22, 101) in
  let s23 = wr(s22, 23, 114) in
  let s24 = wr(s23, 24, 116) in
  let s25 = wr(s24, 25, 32) in
  let s26 = wr(s25, 26, 123) in
  let s27 = wr(s26, 27, 10) in
  let s28 = wr(s27, 28, 32) in
  let s29 = wr(s28, 29, 32) in
  let s30 = wr(s29, 30, 32) in
  let s31 = wr(s30, 31, 32) in
  let s32 = wr(s31, 32, 99) in
  let s33 = wr(s32, 33, 111) in
  let s34 = wr(s33, 34, 110) in
  let s35 = wr(s34, 35, 100) in
  let s36 = wr(s35, 36, 105) in
  let s37 = wr(s36, 37, 116) in
  let s38 = wr(s37, 38, 105) in
  let s39 = wr(s38, 39, 111) in
  let s40 = wr(s39, 40, 110) in
  let s41 = wr(s40, 41, 32) in
  let s42 = wr(s41, 42, 61) in
  let s43 = wr(s42, 43, 32) in
  let s44 = wr(s43, 44, 116) in
  let s45 = wr(s44, 45, 114) in
  let s46 = wr(s45, 46, 117) in
  let s47 = wr(s46, 47, 101) in
  let s48 = wr(s47, 48, 10) in
  let s49 = wr(s48, 49, 32) in
  let s50 = wr(s49, 50, 32) in
  let s51 = wr(s50, 51, 125) in
  let s52 = wr(s51, 52, 10) in
  let s53 = wr(s52, 53, 125) in
  let s54 = wr(s53, 54, 10) in
  s54;
fn load_t15(s:ints) -> ints =
  let s0 = wr(s, 0, 116) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 114) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 102) in
  let s6 = wr(s5, 6, 111) in
  let s7 = wr(s6, 7, 114) in
  let s8 = wr(s7, 8, 109) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 123) in
  let s11 = wr(s10, 11, 10) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 101) in
  let s16 = wr(s15, 16, 113) in
  let s17 = wr(s16, 17, 117) in
  let s18 = wr(s17, 18, 105) in
  let s19 = wr(s18, 19, 114) in
  let s20 = wr(s19, 20, 101) in
  let s21 = wr(s20, 21, 100) in
  let s22 = wr(s21, 22, 95) in
  let s23 = wr(s22, 23, 112) in
  let s24 = wr(s23, 24, 114) in
  let s25 = wr(s24, 25, 111) in
  let s26 = wr(s25, 26, 118) in
  let s27 = wr(s26, 27, 105) in
  let s28 = wr(s27, 28, 100) in
  let s29 = wr(s28, 29, 101) in
  let s30 = wr(s29, 30, 114) in
  let s31 = wr(s30, 31, 115) in
  let s32 = wr(s31, 32, 32) in
  let s33 = wr(s32, 33, 123) in
  let s34 = wr(s33, 34, 10) in
  let s35 = wr(s34, 35, 32) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 32) in
  let s38 = wr(s37, 38, 32) in
  let s39 = wr(s38, 39, 97) in
  let s40 = wr(s39, 40, 119) in
  let s41 = wr(s40, 41, 115) in
  let s42 = wr(s41, 42, 32) in
  let s43 = wr(s42, 43, 61) in
  let s44 = wr(s43, 44, 32) in
  let s45 = wr(s44, 45, 123) in
  let s46 = wr(s45, 46, 32) in
  let s47 = wr(s46, 47, 115) in
  let s48 = wr(s47, 48, 111) in
  let s49 = wr(s48, 49, 117) in
  let s50 = wr(s49, 50, 114) in
  let s51 = wr(s50, 51, 99) in
  let s52 = wr(s51, 52, 101) in
  let s53 = wr(s52, 53, 32) in
  let s54 = wr(s53, 54, 61) in
  let s55 = wr(s54, 55, 32) in
  let s56 = wr(s55, 56, 34) in
  let s57 = wr(s56, 57, 104) in
  let s58 = wr(s57, 58, 97) in
  let s59 = wr(s58, 59, 115) in
  let s60 = wr(s59, 60, 104) in
  let s61 = wr(s60, 61, 105) in
  let s62 = wr(s61, 62, 99) in
  let s63 = wr(s62, 63, 111) in
  let s64 = wr(s63, 64, 114) in
  let s65 = wr(s64, 65, 112) in
  let s66 = wr(s65, 66, 47) in
  let s67 = wr(s66, 67, 97) in
  let s68 = wr(s67, 68, 119) in
  let s69 = wr(s68, 69, 115) in
  let s70 = wr(s69, 70, 34) in
  let s71 = wr(s70, 71, 32) in
  let s72 = wr(s71, 72, 125) in
  let s73 = wr(s72, 73, 10) in
  let s74 = wr(s73, 74, 32) in
  let s75 = wr(s74, 75, 32) in
  let s76 = wr(s75, 76, 125) in
  let s77 = wr(s76, 77, 10) in
  let s78 = wr(s77, 78, 125) in
  let s79 = wr(s78, 79, 10) in
  s79;
fn load_t16(s:ints) -> ints =
  let s0 = wr(s, 0, 114) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 115) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 114) in
  let s6 = wr(s5, 6, 99) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 98) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 123) in
  let s18 = wr(s17, 18, 125) in
  let s19 = wr(s18, 19, 10) in
  let s20 = wr(s19, 20, 114) in
  let s21 = wr(s20, 21, 101) in
  let s22 = wr(s21, 22, 115) in
  let s23 = wr(s22, 23, 111) in
  let s24 = wr(s23, 24, 117) in
  let s25 = wr(s24, 25, 114) in
  let s26 = wr(s25, 26, 99) in
  let s27 = wr(s26, 27, 101) in
  let s28 = wr(s27, 28, 32) in
  let s29 = wr(s28, 29, 34) in
  let s30 = wr(s29, 30, 99) in
  let s31 = wr(s30, 31, 34) in
  let s32 = wr(s31, 32, 32) in
  let s33 = wr(s32, 33, 34) in
  let s34 = wr(s33, 34, 100) in
  let s35 = wr(s34, 35, 34) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 123) in
  let s38 = wr(s37, 38, 125) in
  let s39 = wr(s38, 39, 10) in
  s39;
fn load_t17(s:ints) -> ints =
  let s0 = wr(s, 0, 112) in
  let s1 = wr(s0, 1, 114) in
  let s2 = wr(s1, 2, 111) in
  let s3 = wr(s2, 3, 118) in
  let s4 = wr(s3, 4, 105) in
  let s5 = wr(s4, 5, 100) in
  let s6 = wr(s5, 6, 101) in
  let s7 = wr(s6, 7, 114) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 119) in
  let s12 = wr(s11, 12, 115) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 123) in
  let s16 = wr(s15, 16, 125) in
  let s17 = wr(s16, 17, 10) in
  let s18 = wr(s17, 18, 112) in
  let s19 = wr(s18, 19, 114) in
  let s20 = wr(s19, 20, 111) in
  let s21 = wr(s20, 21, 118) in
  let s22 = wr(s21, 22, 105) in
  let s23 = wr(s22, 23, 100) in
  let s24 = wr(s23, 24, 101) in
  let s25 = wr(s24, 25, 114) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 34) in
  let s28 = wr(s27, 28, 103) in
  let s29 = wr(s28, 29, 111) in
  let s30 = wr(s29, 30, 111) in
  let s31 = wr(s30, 31, 103) in
  let s32 = wr(s31, 32, 108) in
  let s33 = wr(s32, 33, 101) in
  let s34 = wr(s33, 34, 34) in
  let s35 = wr(s34, 35, 32) in
  let s36 = wr(s35, 36, 123) in
  let s37 = wr(s36, 37, 125) in
  let s38 = wr(s37, 38, 10) in
  s38;
fn load_t18(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 13) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 120) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 61) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 49) in
  let s17 = wr(s16, 17, 13) in
  let s18 = wr(s17, 18, 10) in
  let s19 = wr(s18, 19, 125) in
  let s20 = wr(s19, 20, 13) in
  let s21 = wr(s20, 21, 10) in
  s21;
fn load_t19(s:ints) -> ints =
  let s0 = wr(s, 0, 111) in
  let s1 = wr(s0, 1, 117) in
  let s2 = wr(s1, 2, 116) in
  let s3 = wr(s2, 3, 112) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 34) in
  let s8 = wr(s7, 8, 109) in
  let s9 = wr(s8, 9, 115) in
  let s10 = wr(s9, 10, 103) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 123) in
  let s14 = wr(s13, 14, 10) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 118) in
  let s18 = wr(s17, 18, 97) in
  let s19 = wr(s18, 19, 108) in
  let s20 = wr(s19, 20, 117) in
  let s21 = wr(s20, 21, 101) in
  let s22 = wr(s21, 22, 32) in
  let s23 = wr(s22, 23, 61) in
  let s24 = wr(s23, 24, 32) in
  let s25 = wr(s24, 25, 34) in
  let s26 = wr(s25, 26, 104) in
  let s27 = wr(s26, 27, 105) in
  let s28 = wr(s27, 28, 32) in
  let s29 = wr(s28, 29, 92) in
  let s30 = wr(s29, 30, 34) in
  let s31 = wr(s30, 31, 116) in
  let s32 = wr(s31, 32, 111) in
  let s33 = wr(s32, 33, 102) in
  let s34 = wr(s33, 34, 117) in
  let s35 = wr(s34, 35, 92) in
  let s36 = wr(s35, 36, 34) in
  let s37 = wr(s36, 37, 34) in
  let s38 = wr(s37, 38, 10) in
  let s39 = wr(s38, 39, 125) in
  let s40 = wr(s39, 40, 10) in
  s40;
fn load_t20(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 115) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 61) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 125) in
  let s17 = wr(s16, 17, 123) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 10) in
  let s20 = wr(s19, 20, 125) in
  let s21 = wr(s20, 21, 10) in
  s21;
fn load_t21(s:ints) -> ints =
  let s0 = wr(s, 0, 116) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 114) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 102) in
  let s6 = wr(s5, 6, 111) in
  let s7 = wr(s6, 7, 114) in
  let s8 = wr(s7, 8, 109) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 123) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 114) in
  let s13 = wr(s12, 13, 101) in
  let s14 = wr(s13, 14, 113) in
  let s15 = wr(s14, 15, 117) in
  let s16 = wr(s15, 16, 105) in
  let s17 = wr(s16, 17, 114) in
  let s18 = wr(s17, 18, 101) in
  let s19 = wr(s18, 19, 100) in
  let s20 = wr(s19, 20, 95) in
  let s21 = wr(s20, 21, 118) in
  let s22 = wr(s21, 22, 101) in
  let s23 = wr(s22, 23, 114) in
  let s24 = wr(s23, 24, 115) in
  let s25 = wr(s24, 25, 105) in
  let s26 = wr(s25, 26, 111) in
  let s27 = wr(s26, 27, 110) in
  let s28 = wr(s27, 28, 32) in
  let s29 = wr(s28, 29, 61) in
  let s30 = wr(s29, 30, 32) in
  let s31 = wr(s30, 31, 34) in
  let s32 = wr(s31, 32, 62) in
  let s33 = wr(s32, 33, 61) in
  let s34 = wr(s33, 34, 32) in
  let s35 = wr(s34, 35, 49) in
  let s36 = wr(s35, 36, 46) in
  let s37 = wr(s36, 37, 54) in
  let s38 = wr(s37, 38, 46) in
  let s39 = wr(s38, 39, 48) in
  let s40 = wr(s39, 40, 34) in
  let s41 = wr(s40, 41, 32) in
  let s42 = wr(s41, 42, 125) in
  let s43 = wr(s42, 43, 10) in
  let s44 = wr(s43, 44, 112) in
  let s45 = wr(s44, 45, 114) in
  let s46 = wr(s45, 46, 111) in
  let s47 = wr(s46, 47, 118) in
  let s48 = wr(s47, 48, 105) in
  let s49 = wr(s48, 49, 100) in
  let s50 = wr(s49, 50, 101) in
  let s51 = wr(s50, 51, 114) in
  let s52 = wr(s51, 52, 32) in
  let s53 = wr(s52, 53, 34) in
  let s54 = wr(s53, 54, 97) in
  let s55 = wr(s54, 55, 119) in
  let s56 = wr(s55, 56, 115) in
  let s57 = wr(s56, 57, 34) in
  let s58 = wr(s57, 58, 32) in
  let s59 = wr(s58, 59, 123) in
  let s60 = wr(s59, 60, 32) in
  let s61 = wr(s60, 61, 114) in
  let s62 = wr(s61, 62, 101) in
  let s63 = wr(s62, 63, 103) in
  let s64 = wr(s63, 64, 105) in
  let s65 = wr(s64, 65, 111) in
  let s66 = wr(s65, 66, 110) in
  let s67 = wr(s66, 67, 32) in
  let s68 = wr(s67, 68, 61) in
  let s69 = wr(s68, 69, 32) in
  let s70 = wr(s69, 70, 34) in
  let s71 = wr(s70, 71, 117) in
  let s72 = wr(s71, 72, 115) in
  let s73 = wr(s72, 73, 45) in
  let s74 = wr(s73, 74, 101) in
  let s75 = wr(s74, 75, 97) in
  let s76 = wr(s75, 76, 115) in
  let s77 = wr(s76, 77, 116) in
  let s78 = wr(s77, 78, 45) in
  let s79 = wr(s78, 79, 49) in
  let s80 = wr(s79, 80, 34) in
  let s81 = wr(s80, 81, 32) in
  let s82 = wr(s81, 82, 125) in
  let s83 = wr(s82, 83, 10) in
  let s84 = wr(s83, 84, 114) in
  let s85 = wr(s84, 85, 101) in
  let s86 = wr(s85, 86, 115) in
  let s87 = wr(s86, 87, 111) in
  let s88 = wr(s87, 88, 117) in
  let s89 = wr(s88, 89, 114) in
  let s90 = wr(s89, 90, 99) in
  let s91 = wr(s90, 91, 101) in
  let s92 = wr(s91, 92, 32) in
  let s93 = wr(s92, 93, 34) in
  let s94 = wr(s93, 94, 97) in
  let s95 = wr(s94, 95, 119) in
  let s96 = wr(s95, 96, 115) in
  let s97 = wr(s96, 97, 95) in
  let s98 = wr(s97, 98, 118) in
  let s99 = wr(s98, 99, 112) in
  let s100 = wr(s99, 100, 99) in
  let s101 = wr(s100, 101, 34) in
  let s102 = wr(s101, 102, 32) in
  let s103 = wr(s102, 103, 34) in
  let s104 = wr(s103, 104, 109) in
  let s105 = wr(s104, 105, 97) in
  let s106 = wr(s105, 106, 105) in
  let s107 = wr(s106, 107, 110) in
  let s108 = wr(s107, 108, 34) in
  let s109 = wr(s108, 109, 32) in
  let s110 = wr(s109, 110, 123) in
  let s111 = wr(s110, 111, 32) in
  let s112 = wr(s111, 112, 99) in
  let s113 = wr(s112, 113, 105) in
  let s114 = wr(s113, 114, 100) in
  let s115 = wr(s114, 115, 114) in
  let s116 = wr(s115, 116, 95) in
  let s117 = wr(s116, 117, 98) in
  let s118 = wr(s117, 118, 108) in
  let s119 = wr(s118, 119, 111) in
  let s120 = wr(s119, 120, 99) in
  let s121 = wr(s120, 121, 107) in
  let s122 = wr(s121, 122, 32) in
  let s123 = wr(s122, 123, 61) in
  let s124 = wr(s123, 124, 32) in
  let s125 = wr(s124, 125, 34) in
  let s126 = wr(s125, 126, 49) in
  let s127 = wr(s126, 127, 48) in
  let s128 = wr(s127, 128, 46) in
  let s129 = wr(s128, 129, 48) in
  let s130 = wr(s129, 130, 46) in
  let s131 = wr(s130, 131, 48) in
  let s132 = wr(s131, 132, 46) in
  let s133 = wr(s132, 133, 48) in
  let s134 = wr(s133, 134, 47) in
  let s135 = wr(s134, 135, 49) in
  let s136 = wr(s135, 136, 54) in
  let s137 = wr(s136, 137, 34) in
  let s138 = wr(s137, 138, 32) in
  let s139 = wr(s138, 139, 125) in
  let s140 = wr(s139, 140, 10) in
  let s141 = wr(s140, 141, 100) in
  let s142 = wr(s141, 142, 97) in
  let s143 = wr(s142, 143, 116) in
  let s144 = wr(s143, 144, 97) in
  let s145 = wr(s144, 145, 32) in
  let s146 = wr(s145, 146, 34) in
  let s147 = wr(s146, 147, 97) in
  let s148 = wr(s147, 148, 119) in
  let s149 = wr(s148, 149, 115) in
  let s150 = wr(s149, 150, 95) in
  let s151 = wr(s150, 151, 114) in
  let s152 = wr(s151, 152, 101) in
  let s153 = wr(s152, 153, 103) in
  let s154 = wr(s153, 154, 105) in
  let s155 = wr(s154, 155, 111) in
  let s156 = wr(s155, 156, 110) in
  let s157 = wr(s156, 157, 34) in
  let s158 = wr(s157, 158, 32) in
  let s159 = wr(s158, 159, 34) in
  let s160 = wr(s159, 160, 99) in
  let s161 = wr(s160, 161, 117) in
  let s162 = wr(s161, 162, 114) in
  let s163 = wr(s162, 163, 34) in
  let s164 = wr(s163, 164, 32) in
  let s165 = wr(s164, 165, 123) in
  let s166 = wr(s165, 166, 125) in
  let s167 = wr(s166, 167, 10) in
  let s168 = wr(s167, 168, 118) in
  let s169 = wr(s168, 169, 97) in
  let s170 = wr(s169, 170, 114) in
  let s171 = wr(s170, 171, 105) in
  let s172 = wr(s171, 172, 97) in
  let s173 = wr(s172, 173, 98) in
  let s174 = wr(s173, 174, 108) in
  let s175 = wr(s174, 175, 101) in
  let s176 = wr(s175, 176, 32) in
  let s177 = wr(s176, 177, 34) in
  let s178 = wr(s177, 178, 110) in
  let s179 = wr(s178, 179, 97) in
  let s180 = wr(s179, 180, 109) in
  let s181 = wr(s180, 181, 101) in
  let s182 = wr(s181, 182, 34) in
  let s183 = wr(s182, 183, 32) in
  let s184 = wr(s183, 184, 123) in
  let s185 = wr(s184, 185, 32) in
  let s186 = wr(s185, 186, 100) in
  let s187 = wr(s186, 187, 101) in
  let s188 = wr(s187, 188, 102) in
  let s189 = wr(s188, 189, 97) in
  let s190 = wr(s189, 190, 117) in
  let s191 = wr(s190, 191, 108) in
  let s192 = wr(s191, 192, 116) in
  let s193 = wr(s192, 193, 32) in
  let s194 = wr(s193, 194, 61) in
  let s195 = wr(s194, 195, 32) in
  let s196 = wr(s195, 196, 34) in
  let s197 = wr(s196, 197, 97) in
  let s198 = wr(s197, 198, 112) in
  let s199 = wr(s198, 199, 112) in
  let s200 = wr(s199, 200, 34) in
  let s201 = wr(s200, 201, 32) in
  let s202 = wr(s201, 202, 125) in
  let s203 = wr(s202, 203, 10) in
  let s204 = wr(s203, 204, 111) in
  let s205 = wr(s204, 205, 117) in
  let s206 = wr(s205, 206, 116) in
  let s207 = wr(s206, 207, 112) in
  let s208 = wr(s207, 208, 117) in
  let s209 = wr(s208, 209, 116) in
  let s210 = wr(s209, 210, 32) in
  let s211 = wr(s210, 211, 34) in
  let s212 = wr(s211, 212, 118) in
  let s213 = wr(s212, 213, 112) in
  let s214 = wr(s213, 214, 99) in
  let s215 = wr(s214, 215, 95) in
  let s216 = wr(s215, 216, 105) in
  let s217 = wr(s216, 217, 100) in
  let s218 = wr(s217, 218, 34) in
  let s219 = wr(s218, 219, 32) in
  let s220 = wr(s219, 220, 123) in
  let s221 = wr(s220, 221, 32) in
  let s222 = wr(s221, 222, 118) in
  let s223 = wr(s222, 223, 97) in
  let s224 = wr(s223, 224, 108) in
  let s225 = wr(s224, 225, 117) in
  let s226 = wr(s225, 226, 101) in
  let s227 = wr(s226, 227, 32) in
  let s228 = wr(s227, 228, 61) in
  let s229 = wr(s228, 229, 32) in
  let s230 = wr(s229, 230, 97) in
  let s231 = wr(s230, 231, 119) in
  let s232 = wr(s231, 232, 115) in
  let s233 = wr(s232, 233, 95) in
  let s234 = wr(s233, 234, 118) in
  let s235 = wr(s234, 235, 112) in
  let s236 = wr(s235, 236, 99) in
  let s237 = wr(s236, 237, 46) in
  let s238 = wr(s237, 238, 109) in
  let s239 = wr(s238, 239, 97) in
  let s240 = wr(s239, 240, 105) in
  let s241 = wr(s240, 241, 110) in
  let s242 = wr(s241, 242, 46) in
  let s243 = wr(s242, 243, 105) in
  let s244 = wr(s243, 244, 100) in
  let s245 = wr(s244, 245, 32) in
  let s246 = wr(s245, 246, 125) in
  let s247 = wr(s246, 247, 10) in
  let s248 = wr(s247, 248, 108) in
  let s249 = wr(s248, 249, 111) in
  let s250 = wr(s249, 250, 99) in
  let s251 = wr(s250, 251, 97) in
  let s252 = wr(s251, 252, 108) in
  let s253 = wr(s252, 253, 115) in
  let s254 = wr(s253, 254, 32) in
  let s255 = wr(s254, 255, 123) in
  let s256 = wr(s255, 256, 32) in
  let s257 = wr(s256, 257, 116) in
  let s258 = wr(s257, 258, 97) in
  let s259 = wr(s258, 259, 103) in
  let s260 = wr(s259, 260, 32) in
  let s261 = wr(s260, 261, 61) in
  let s262 = wr(s261, 262, 32) in
  let s263 = wr(s262, 263, 34) in
  let s264 = wr(s263, 264, 118) in
  let s265 = wr(s264, 265, 49) in
  let s266 = wr(s265, 266, 34) in
  let s267 = wr(s266, 267, 32) in
  let s268 = wr(s267, 268, 125) in
  let s269 = wr(s268, 269, 10) in
  let s270 = wr(s269, 270, 109) in
  let s271 = wr(s270, 271, 111) in
  let s272 = wr(s271, 272, 100) in
  let s273 = wr(s272, 273, 117) in
  let s274 = wr(s273, 274, 108) in
  let s275 = wr(s274, 275, 101) in
  let s276 = wr(s275, 276, 32) in
  let s277 = wr(s276, 277, 34) in
  let s278 = wr(s277, 278, 110) in
  let s279 = wr(s278, 279, 101) in
  let s280 = wr(s279, 280, 116) in
  let s281 = wr(s280, 281, 34) in
  let s282 = wr(s281, 282, 32) in
  let s283 = wr(s282, 283, 123) in
  let s284 = wr(s283, 284, 32) in
  let s285 = wr(s284, 285, 115) in
  let s286 = wr(s285, 286, 111) in
  let s287 = wr(s286, 287, 117) in
  let s288 = wr(s287, 288, 114) in
  let s289 = wr(s288, 289, 99) in
  let s290 = wr(s289, 290, 101) in
  let s291 = wr(s290, 291, 32) in
  let s292 = wr(s291, 292, 61) in
  let s293 = wr(s292, 293, 32) in
  let s294 = wr(s293, 294, 34) in
  let s295 = wr(s294, 295, 46) in
  let s296 = wr(s295, 296, 47) in
  let s297 = wr(s296, 297, 110) in
  let s298 = wr(s297, 298, 101) in
  let s299 = wr(s298, 299, 116) in
  let s300 = wr(s299, 300, 34) in
  let s301 = wr(s300, 301, 32) in
  let s302 = wr(s301, 302, 125) in
  let s303 = wr(s302, 303, 10) in
  let s304 = wr(s303, 304, 109) in
  let s305 = wr(s304, 305, 111) in
  let s306 = wr(s305, 306, 118) in
  let s307 = wr(s306, 307, 101) in
  let s308 = wr(s307, 308, 100) in
  let s309 = wr(s308, 309, 32) in
  let s310 = wr(s309, 310, 123) in
  let s311 = wr(s310, 311, 32) in
  let s312 = wr(s311, 312, 102) in
  let s313 = wr(s312, 313, 114) in
  let s314 = wr(s313, 314, 111) in
  let s315 = wr(s314, 315, 109) in
  let s316 = wr(s315, 316, 32) in
  let s317 = wr(s316, 317, 61) in
  let s318 = wr(s317, 318, 32) in
  let s319 = wr(s318, 319, 97) in
  let s320 = wr(s319, 320, 46) in
  let s321 = wr(s320, 321, 98) in
  let s322 = wr(s321, 322, 32) in
  let s323 = wr(s322, 323, 116) in
  let s324 = wr(s323, 324, 111) in
  let s325 = wr(s324, 325, 32) in
  let s326 = wr(s325, 326, 61) in
  let s327 = wr(s326, 327, 32) in
  let s328 = wr(s327, 328, 99) in
  let s329 = wr(s328, 329, 46) in
  let s330 = wr(s329, 330, 100) in
  let s331 = wr(s330, 331, 32) in
  let s332 = wr(s331, 332, 125) in
  let s333 = wr(s332, 333, 10) in
  let s334 = wr(s333, 334, 105) in
  let s335 = wr(s334, 335, 109) in
  let s336 = wr(s335, 336, 112) in
  let s337 = wr(s336, 337, 111) in
  let s338 = wr(s337, 338, 114) in
  let s339 = wr(s338, 339, 116) in
  let s340 = wr(s339, 340, 32) in
  let s341 = wr(s340, 341, 123) in
  let s342 = wr(s341, 342, 32) in
  let s343 = wr(s342, 343, 116) in
  let s344 = wr(s343, 344, 111) in
  let s345 = wr(s344, 345, 32) in
  let s346 = wr(s345, 346, 61) in
  let s347 = wr(s346, 347, 32) in
  let s348 = wr(s347, 348, 97) in
  let s349 = wr(s348, 349, 46) in
  let s350 = wr(s349, 350, 98) in
  let s351 = wr(s350, 351, 32) in
  let s352 = wr(s351, 352, 105) in
  let s353 = wr(s352, 353, 100) in
  let s354 = wr(s353, 354, 32) in
  let s355 = wr(s354, 355, 61) in
  let s356 = wr(s355, 356, 32) in
  let s357 = wr(s356, 357, 34) in
  let s358 = wr(s357, 358, 120) in
  let s359 = wr(s358, 359, 34) in
  let s360 = wr(s359, 360, 32) in
  let s361 = wr(s360, 361, 125) in
  let s362 = wr(s361, 362, 10) in
  let s363 = wr(s362, 363, 114) in
  let s364 = wr(s363, 364, 101) in
  let s365 = wr(s364, 365, 109) in
  let s366 = wr(s365, 366, 111) in
  let s367 = wr(s366, 367, 118) in
  let s368 = wr(s367, 368, 101) in
  let s369 = wr(s368, 369, 100) in
  let s370 = wr(s369, 370, 32) in
  let s371 = wr(s370, 371, 123) in
  let s372 = wr(s371, 372, 32) in
  let s373 = wr(s372, 373, 102) in
  let s374 = wr(s373, 374, 114) in
  let s375 = wr(s374, 375, 111) in
  let s376 = wr(s375, 376, 109) in
  let s377 = wr(s376, 377, 32) in
  let s378 = wr(s377, 378, 61) in
  let s379 = wr(s378, 379, 32) in
  let s380 = wr(s379, 380, 97) in
  let s381 = wr(s380, 381, 46) in
  let s382 = wr(s381, 382, 111) in
  let s383 = wr(s382, 383, 108) in
  let s384 = wr(s383, 384, 100) in
  let s385 = wr(s384, 385, 32) in
  let s386 = wr(s385, 386, 125) in
  let s387 = wr(s386, 387, 10) in
  let s388 = wr(s387, 388, 99) in
  let s389 = wr(s388, 389, 104) in
  let s390 = wr(s389, 390, 101) in
  let s391 = wr(s390, 391, 99) in
  let s392 = wr(s391, 392, 107) in
  let s393 = wr(s392, 393, 32) in
  let s394 = wr(s393, 394, 34) in
  let s395 = wr(s394, 395, 111) in
  let s396 = wr(s395, 396, 107) in
  let s397 = wr(s396, 397, 34) in
  let s398 = wr(s397, 398, 32) in
  let s399 = wr(s398, 399, 123) in
  let s400 = wr(s399, 400, 32) in
  let s401 = wr(s400, 401, 97) in
  let s402 = wr(s401, 402, 115) in
  let s403 = wr(s402, 403, 115) in
  let s404 = wr(s403, 404, 101) in
  let s405 = wr(s404, 405, 114) in
  let s406 = wr(s405, 406, 116) in
  let s407 = wr(s406, 407, 32) in
  let s408 = wr(s407, 408, 123) in
  let s409 = wr(s408, 409, 32) in
  let s410 = wr(s409, 410, 99) in
  let s411 = wr(s410, 411, 111) in
  let s412 = wr(s411, 412, 110) in
  let s413 = wr(s412, 413, 100) in
  let s414 = wr(s413, 414, 105) in
  let s415 = wr(s414, 415, 116) in
  let s416 = wr(s415, 416, 105) in
  let s417 = wr(s416, 417, 111) in
  let s418 = wr(s417, 418, 110) in
  let s419 = wr(s418, 419, 32) in
  let s420 = wr(s419, 420, 61) in
  let s421 = wr(s420, 421, 32) in
  let s422 = wr(s421, 422, 116) in
  let s423 = wr(s422, 423, 114) in
  let s424 = wr(s423, 424, 117) in
  let s425 = wr(s424, 425, 101) in
  let s426 = wr(s425, 426, 32) in
  let s427 = wr(s426, 427, 125) in
  let s428 = wr(s427, 428, 32) in
  let s429 = wr(s428, 429, 125) in
  let s430 = wr(s429, 430, 10) in
  s430;
fn load_t22(s:ints) -> ints =
  let s0 = wr(s, 0, 98) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 107) in
  let s4 = wr(s3, 4, 101) in
  let s5 = wr(s4, 5, 110) in
  let s6 = wr(s5, 6, 100) in
  let s7 = wr(s6, 7, 32) in
  let s8 = wr(s7, 8, 123) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 125) in
  let s11 = wr(s10, 11, 10) in
  s11;
fn load_t23(s:ints) -> ints =
  let s0 = wr(s, 0, 98) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 103) in
  let s3 = wr(s2, 3, 117) in
  let s4 = wr(s3, 4, 115) in
  let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 123) in
  let s7 = wr(s6, 7, 125) in
  let s8 = wr(s7, 8, 10) in
  s8;
fn load_t24(s:ints) -> ints =
  let s0 = wr(s, 0, 116) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 114) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 102) in
  let s6 = wr(s5, 6, 111) in
  let s7 = wr(s6, 7, 114) in
  let s8 = wr(s7, 8, 109) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 120) in
  let s13 = wr(s12, 13, 116) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 97) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 123) in
  let s19 = wr(s18, 19, 125) in
  let s20 = wr(s19, 20, 10) in
  s20;
fn load_t25(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 34) in
  let s8 = wr(s7, 8, 101) in
  let s9 = wr(s8, 9, 120) in
  let s10 = wr(s9, 10, 116) in
  let s11 = wr(s10, 11, 114) in
  let s12 = wr(s11, 12, 97) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 123) in
  let s16 = wr(s15, 16, 125) in
  let s17 = wr(s16, 17, 10) in
  s17;
fn load_t26(s:ints) -> ints =
  let s0 = wr(s, 0, 109) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 118) in
  let s3 = wr(s2, 3, 101) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 34) in
  let s7 = wr(s6, 7, 120) in
  let s8 = wr(s7, 8, 34) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 123) in
  let s11 = wr(s10, 11, 125) in
  let s12 = wr(s11, 12, 10) in
  s12;
fn load_t27(s:ints) -> ints =
  let s0 = wr(s, 0, 105) in
  let s1 = wr(s0, 1, 109) in
  let s2 = wr(s1, 2, 112) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 114) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 34) in
  let s8 = wr(s7, 8, 120) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 123) in
  let s12 = wr(s11, 12, 125) in
  let s13 = wr(s12, 13, 10) in
  s13;
fn load_t28(s:ints) -> ints =
  let s0 = wr(s, 0, 114) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 109) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 118) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 100) in
  let s7 = wr(s6, 7, 32) in
  let s8 = wr(s7, 8, 34) in
  let s9 = wr(s8, 9, 120) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 123) in
  let s13 = wr(s12, 13, 125) in
  let s14 = wr(s13, 14, 10) in
  s14;
fn load_t29(s:ints) -> ints =
  let s0 = wr(s, 0, 112) in
  let s1 = wr(s0, 1, 114) in
  let s2 = wr(s1, 2, 111) in
  let s3 = wr(s2, 3, 118) in
  let s4 = wr(s3, 4, 105) in
  let s5 = wr(s4, 5, 100) in
  let s6 = wr(s5, 6, 101) in
  let s7 = wr(s6, 7, 114) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 123) in
  let s10 = wr(s9, 10, 125) in
  let s11 = wr(s10, 11, 10) in
  s11;
fn load_t30(s:ints) -> ints =
  let s0 = wr(s, 0, 112) in
  let s1 = wr(s0, 1, 114) in
  let s2 = wr(s1, 2, 111) in
  let s3 = wr(s2, 3, 118) in
  let s4 = wr(s3, 4, 105) in
  let s5 = wr(s4, 5, 100) in
  let s6 = wr(s5, 6, 101) in
  let s7 = wr(s6, 7, 114) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 98) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 123) in
  let s18 = wr(s17, 18, 125) in
  let s19 = wr(s18, 19, 10) in
  s19;
fn load_t31(s:ints) -> ints =
  let s0 = wr(s, 0, 118) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 105) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 98) in
  let s6 = wr(s5, 6, 108) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 123) in
  let s10 = wr(s9, 10, 125) in
  let s11 = wr(s10, 11, 10) in
  s11;
fn load_t32(s:ints) -> ints =
  let s0 = wr(s, 0, 111) in
  let s1 = wr(s0, 1, 117) in
  let s2 = wr(s1, 2, 116) in
  let s3 = wr(s2, 3, 112) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 125) in
  let s9 = wr(s8, 9, 10) in
  s9;
fn load_t33(s:ints) -> ints =
  let s0 = wr(s, 0, 109) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 100) in
  let s3 = wr(s2, 3, 117) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 125) in
  let s9 = wr(s8, 9, 10) in
  s9;
fn load_t34(s:ints) -> ints =
  let s0 = wr(s, 0, 99) in
  let s1 = wr(s0, 1, 104) in
  let s2 = wr(s1, 2, 101) in
  let s3 = wr(s2, 3, 99) in
  let s4 = wr(s3, 4, 107) in
  let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 123) in
  let s7 = wr(s6, 7, 125) in
  let s8 = wr(s7, 8, 10) in
  s8;
fn load_t35(s:ints) -> ints =
  let s0 = wr(s, 0, 114) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 115) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 114) in
  let s6 = wr(s5, 6, 99) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 119) in
  let s12 = wr(s11, 12, 115) in
  let s13 = wr(s12, 13, 95) in
  let s14 = wr(s13, 14, 118) in
  let s15 = wr(s14, 15, 112) in
  let s16 = wr(s15, 16, 99) in
  let s17 = wr(s16, 17, 34) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 123) in
  let s20 = wr(s19, 20, 125) in
  let s21 = wr(s20, 21, 10) in
  s21;
fn load_t36(s:ints) -> ints =
  let s0 = wr(s, 0, 114) in
  let s1 = wr(s0, 1, 101) in
  let s2 = wr(s1, 2, 115) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 117) in
  let s5 = wr(s4, 5, 114) in
  let s6 = wr(s5, 6, 99) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 98) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 34) in
  let s18 = wr(s17, 18, 99) in
  let s19 = wr(s18, 19, 34) in
  let s20 = wr(s19, 20, 32) in
  let s21 = wr(s20, 21, 123) in
  let s22 = wr(s21, 22, 125) in
  let s23 = wr(s22, 23, 10) in
  s23;
fn load_t37(s:ints) -> ints =
  let s0 = wr(s, 0, 100) in
  let s1 = wr(s0, 1, 97) in
  let s2 = wr(s1, 2, 116) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 32) in
  let s5 = wr(s4, 5, 34) in
  let s6 = wr(s5, 6, 97) in
  let s7 = wr(s6, 7, 119) in
  let s8 = wr(s7, 8, 115) in
  let s9 = wr(s8, 9, 95) in
  let s10 = wr(s9, 10, 114) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 103) in
  let s13 = wr(s12, 13, 105) in
  let s14 = wr(s13, 14, 111) in
  let s15 = wr(s14, 15, 110) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 123) in
  let s19 = wr(s18, 19, 125) in
  let s20 = wr(s19, 20, 10) in
  s20;
fn load_t38(s:ints) -> ints =
  let s0 = wr(s, 0, 112) in
  let s1 = wr(s0, 1, 114) in
  let s2 = wr(s1, 2, 111) in
  let s3 = wr(s2, 3, 118) in
  let s4 = wr(s3, 4, 105) in
  let s5 = wr(s4, 5, 100) in
  let s6 = wr(s5, 6, 101) in
  let s7 = wr(s6, 7, 114) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 123) in
  let s13 = wr(s12, 13, 125) in
  let s14 = wr(s13, 14, 10) in
  s14;
fn load_t39(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 97) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 61) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 49) in
  let s16 = wr(s15, 16, 10) in
  s16;
fn load_t40(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 125) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 125) in
  let s11 = wr(s10, 11, 10) in
  s11;
fn load_t41(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 125) in
  let s9 = wr(s8, 9, 13) in
  s9;
fn load_t42(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 1) in
  let s9 = wr(s8, 9, 125) in
  let s10 = wr(s9, 10, 10) in
  s10;
fn load_t43(s:ints) -> ints =
  let s0 = wr(s, 0, 108) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 123) in
  let s8 = wr(s7, 8, 127) in
  let s9 = wr(s8, 9, 125) in
  let s10 = wr(s9, 10, 10) in
  s10;

fn test_0(s:ints) -> ints =
  let l0 = load_t0(s) in
  let v0 = verify_buf(l0, 6) in
  record_test(v0, 0, 1);
fn test_1(s:ints) -> ints =
  let l0 = load_t1(s) in
  let v0 = verify_buf(l0, 37) in
  record_test(v0, 1, 1);
fn test_2(s:ints) -> ints =
  let l0 = load_t2(s) in
  let v0 = verify_buf(l0, 38) in
  record_test(v0, 2, 1);
fn test_3(s:ints) -> ints =
  let l0 = load_t3(s) in
  let v0 = verify_buf(l0, 46) in
  record_test(v0, 3, 1);
fn test_4(s:ints) -> ints =
  let l0 = load_t4(s) in
  let v0 = verify_buf(l0, 45) in
  record_test(v0, 4, 1);
fn test_5(s:ints) -> ints =
  let l0 = load_t5(s) in
  let v0 = verify_buf(l0, 36) in
  record_test(v0, 5, 1);
fn test_6(s:ints) -> ints =
  let l0 = load_t6(s) in
  let v0 = verify_buf(l0, 37) in
  record_test(v0, 6, 1);
fn test_7(s:ints) -> ints =
  let l0 = load_t7(s) in
  let v0 = verify_buf(l0, 35) in
  record_test(v0, 7, 1);
fn test_8(s:ints) -> ints =
  let l0 = load_t8(s) in
  let v0 = verify_buf(l0, 31) in
  record_test(v0, 8, 1);
fn test_9(s:ints) -> ints =
  let l0 = load_t9(s) in
  let v0 = verify_buf(l0, 27) in
  record_test(v0, 9, 1);
fn test_10(s:ints) -> ints =
  let l0 = load_t10(s) in
  let v0 = verify_buf(l0, 36) in
  record_test(v0, 10, 1);
fn test_11(s:ints) -> ints =
  let l0 = load_t11(s) in
  let v0 = verify_buf(l0, 56) in
  record_test(v0, 11, 1);
fn test_12(s:ints) -> ints =
  let l0 = load_t12(s) in
  let v0 = verify_buf(l0, 53) in
  record_test(v0, 12, 1);
fn test_13(s:ints) -> ints =
  let l0 = load_t13(s) in
  let v0 = verify_buf(l0, 76) in
  record_test(v0, 13, 1);
fn test_14(s:ints) -> ints =
  let l0 = load_t14(s) in
  let v0 = verify_buf(l0, 55) in
  record_test(v0, 14, 1);
fn test_15(s:ints) -> ints =
  let l0 = load_t15(s) in
  let v0 = verify_buf(l0, 80) in
  record_test(v0, 15, 1);
fn test_16(s:ints) -> ints =
  let l0 = load_t16(s) in
  let v0 = verify_buf(l0, 40) in
  record_test(v0, 16, 1);
fn test_17(s:ints) -> ints =
  let l0 = load_t17(s) in
  let v0 = verify_buf(l0, 39) in
  record_test(v0, 17, 1);
fn test_18(s:ints) -> ints =
  let l0 = load_t18(s) in
  let v0 = verify_buf(l0, 22) in
  record_test(v0, 18, 1);
fn test_19(s:ints) -> ints =
  let l0 = load_t19(s) in
  let v0 = verify_buf(l0, 41) in
  record_test(v0, 19, 1);
fn test_20(s:ints) -> ints =
  let l0 = load_t20(s) in
  let v0 = verify_buf(l0, 22) in
  record_test(v0, 20, 1);
fn test_21(s:ints) -> ints =
  let l0 = load_t21(s) in
  let v0 = verify_buf(l0, 431) in
  record_test(v0, 21, 1);
fn test_22(s:ints) -> ints =
  let l0 = load_t22(s) in
  let v0 = verify_buf(l0, 12) in
  record_test(v0, 22, 0);
fn test_23(s:ints) -> ints =
  let l0 = load_t23(s) in
  let v0 = verify_buf(l0, 9) in
  record_test(v0, 23, 0);
fn test_24(s:ints) -> ints =
  let l0 = load_t24(s) in
  let v0 = verify_buf(l0, 21) in
  record_test(v0, 24, 0);
fn test_25(s:ints) -> ints =
  let l0 = load_t25(s) in
  let v0 = verify_buf(l0, 18) in
  record_test(v0, 25, 0);
fn test_26(s:ints) -> ints =
  let l0 = load_t26(s) in
  let v0 = verify_buf(l0, 13) in
  record_test(v0, 26, 0);
fn test_27(s:ints) -> ints =
  let l0 = load_t27(s) in
  let v0 = verify_buf(l0, 14) in
  record_test(v0, 27, 0);
fn test_28(s:ints) -> ints =
  let l0 = load_t28(s) in
  let v0 = verify_buf(l0, 15) in
  record_test(v0, 28, 0);
fn test_29(s:ints) -> ints =
  let l0 = load_t29(s) in
  let v0 = verify_buf(l0, 12) in
  record_test(v0, 29, 0);
fn test_30(s:ints) -> ints =
  let l0 = load_t30(s) in
  let v0 = verify_buf(l0, 20) in
  record_test(v0, 30, 0);
fn test_31(s:ints) -> ints =
  let l0 = load_t31(s) in
  let v0 = verify_buf(l0, 12) in
  record_test(v0, 31, 0);
fn test_32(s:ints) -> ints =
  let l0 = load_t32(s) in
  let v0 = verify_buf(l0, 10) in
  record_test(v0, 32, 0);
fn test_33(s:ints) -> ints =
  let l0 = load_t33(s) in
  let v0 = verify_buf(l0, 10) in
  record_test(v0, 33, 0);
fn test_34(s:ints) -> ints =
  let l0 = load_t34(s) in
  let v0 = verify_buf(l0, 9) in
  record_test(v0, 34, 0);
fn test_35(s:ints) -> ints =
  let l0 = load_t35(s) in
  let v0 = verify_buf(l0, 22) in
  record_test(v0, 35, 0);
fn test_36(s:ints) -> ints =
  let l0 = load_t36(s) in
  let v0 = verify_buf(l0, 24) in
  record_test(v0, 36, 0);
fn test_37(s:ints) -> ints =
  let l0 = load_t37(s) in
  let v0 = verify_buf(l0, 21) in
  record_test(v0, 37, 0);
fn test_38(s:ints) -> ints =
  let l0 = load_t38(s) in
  let v0 = verify_buf(l0, 15) in
  record_test(v0, 38, 0);
fn test_39(s:ints) -> ints =
  let l0 = load_t39(s) in
  let v0 = verify_buf(l0, 17) in
  record_test(v0, 39, 0);
fn test_40(s:ints) -> ints =
  let l0 = load_t40(s) in
  let v0 = verify_buf(l0, 12) in
  record_test(v0, 40, 0);
fn test_41(s:ints) -> ints =
  let l0 = load_t41(s) in
  let v0 = verify_buf(l0, 10) in
  record_test(v0, 41, 0);
fn test_42(s:ints) -> ints =
  let l0 = load_t42(s) in
  let v0 = verify_buf(l0, 11) in
  record_test(v0, 42, 0);
fn test_43(s:ints) -> ints =
  let l0 = load_t43(s) in
  let v0 = verify_buf(l0, 11) in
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
  let h7 = wr(h6, 7943, 1414481493) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  wr(r3, 7936, passed == 44 ? 1 : 0);
