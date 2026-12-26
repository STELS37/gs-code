// Hotwire Turbo Frontend Framework YAML Config Validator — Pure GS zero-libc ELF64
// Strict top-level YAML allowlist validator: # comments, LF/CRLF, tab & control-byte rejection,
// 12-bit duplicate top-level key mask via staged pending slot (572 -> 560).
// Allowlisted keys: drive, formMode, cache, progressBarDelay, stream, frame, prefetch, refreshMethod, refreshScroll, morph, plugins, minify

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn key_bit(kid:int) -> int =
  (kid == 0) ? 1 : (kid == 1) ? 2 : (kid == 2) ? 4 : (kid == 3) ? 8 :
  (kid == 4) ? 16 : (kid == 5) ? 32 : (kid == 6) ? 64 : (kid == 7) ? 128 :
  (kid == 8) ? 256 : (kid == 9) ? 512 : (kid == 10) ? 1024 : (kid == 11) ? 2048 : 0;

fn bit_set(mask:int, bit:int) -> int =
  (bit <= 0) ? 0 : (((mask / bit) % 2) == 1) ? 1 : 0;

fn eq_k1_0(s:ints) -> int = (r(s, 128) == 102 && r(s, 129) == 111 && r(s, 130) == 114 && r(s, 131) == 109 && r(s, 132) == 77 && r(s, 133) == 111) ? 1 : 0;
fn eq_k1_1(s:ints) -> int = (r(s, 134) == 100 && r(s, 135) == 101) ? 1 : 0;
fn eq_k3_0(s:ints) -> int = (r(s, 128) == 112 && r(s, 129) == 114 && r(s, 130) == 111 && r(s, 131) == 103 && r(s, 132) == 114 && r(s, 133) == 101) ? 1 : 0;
fn eq_k3_1(s:ints) -> int = (r(s, 134) == 115 && r(s, 135) == 115 && r(s, 136) == 66 && r(s, 137) == 97 && r(s, 138) == 114 && r(s, 139) == 68) ? 1 : 0;
fn eq_k3_2(s:ints) -> int = (r(s, 140) == 101 && r(s, 141) == 108 && r(s, 142) == 97 && r(s, 143) == 121) ? 1 : 0;
fn eq_k6_0(s:ints) -> int = (r(s, 128) == 112 && r(s, 129) == 114 && r(s, 130) == 101 && r(s, 131) == 102 && r(s, 132) == 101 && r(s, 133) == 116) ? 1 : 0;
fn eq_k6_1(s:ints) -> int = (r(s, 134) == 99 && r(s, 135) == 104) ? 1 : 0;
fn eq_k7_0(s:ints) -> int = (r(s, 128) == 114 && r(s, 129) == 101 && r(s, 130) == 102 && r(s, 131) == 114 && r(s, 132) == 101 && r(s, 133) == 115) ? 1 : 0;
fn eq_k7_1(s:ints) -> int = (r(s, 134) == 104 && r(s, 135) == 77 && r(s, 136) == 101 && r(s, 137) == 116 && r(s, 138) == 104 && r(s, 139) == 111) ? 1 : 0;
fn eq_k7_2(s:ints) -> int = (r(s, 140) == 100) ? 1 : 0;
fn eq_k8_0(s:ints) -> int = (r(s, 128) == 114 && r(s, 129) == 101 && r(s, 130) == 102 && r(s, 131) == 114 && r(s, 132) == 101 && r(s, 133) == 115) ? 1 : 0;
fn eq_k8_1(s:ints) -> int = (r(s, 134) == 104 && r(s, 135) == 83 && r(s, 136) == 99 && r(s, 137) == 114 && r(s, 138) == 111 && r(s, 139) == 108) ? 1 : 0;
fn eq_k8_2(s:ints) -> int = (r(s, 140) == 108) ? 1 : 0;
fn eq_k10_0(s:ints) -> int = (r(s, 128) == 112 && r(s, 129) == 108 && r(s, 130) == 117 && r(s, 131) == 103 && r(s, 132) == 105 && r(s, 133) == 110) ? 1 : 0;
fn eq_k10_1(s:ints) -> int = (r(s, 134) == 115) ? 1 : 0;

fn match_key(s:ints, len:int) -> int =
  (len == 5 && r(s, 128) == 100 && r(s, 129) == 114 && r(s, 130) == 105 && r(s, 131) == 118 && r(s, 132) == 101) ? 0 :
  (len == 8 && eq_k1_0(s) == 1 && eq_k1_1(s) == 1) ? 1 :
  (len == 5 && r(s, 128) == 99 && r(s, 129) == 97 && r(s, 130) == 99 && r(s, 131) == 104 && r(s, 132) == 101) ? 2 :
  (len == 16 && eq_k3_0(s) == 1 && eq_k3_1(s) == 1 && eq_k3_2(s) == 1) ? 3 :
  (len == 6 && r(s, 128) == 115 && r(s, 129) == 116 && r(s, 130) == 114 && r(s, 131) == 101 && r(s, 132) == 97 && r(s, 133) == 109) ? 4 :
  (len == 5 && r(s, 128) == 102 && r(s, 129) == 114 && r(s, 130) == 97 && r(s, 131) == 109 && r(s, 132) == 101) ? 5 :
  (len == 8 && eq_k6_0(s) == 1 && eq_k6_1(s) == 1) ? 6 :
  (len == 13 && eq_k7_0(s) == 1 && eq_k7_1(s) == 1 && eq_k7_2(s) == 1) ? 7 :
  (len == 13 && eq_k8_0(s) == 1 && eq_k8_1(s) == 1 && eq_k8_2(s) == 1) ? 8 :
  (len == 5 && r(s, 128) == 109 && r(s, 129) == 111 && r(s, 130) == 114 && r(s, 131) == 112 && r(s, 132) == 104) ? 9 :
  (len == 7 && eq_k10_0(s) == 1 && eq_k10_1(s) == 1) ? 10 :
  (len == 6 && r(s, 128) == 109 && r(s, 129) == 105 && r(s, 130) == 110 && r(s, 131) == 105 && r(s, 132) == 102 && r(s, 133) == 121) ? 11 :
  -1;

fn is_ctrl_bad(b:int) -> int =
  (b == 9 || (b < 32 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn is_key_char(b:int) -> int =
  ((b >= 97 && b <= 122) || (b >= 65 && b <= 90) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints = w(s, 71, code);

fn commit_pending(s:ints) -> ints =
  let pbit = r(s, 572) in
  let mask = r(s, 560) in
  let err0 = r(s, 71) in
  let is_dup = (pbit > 0 && bit_set(mask, pbit) == 1) ? 1 : 0 in
  let err = (is_dup == 1) ? 2 : err0 in
  let nmask = (pbit > 0 && is_dup == 0 && err == 0) ? (mask + pbit) : mask in
  let s1 = w(s, 71, err) in
  let s2 = w(s1, 560, nmask) in
  w(s2, 572, 0);

fn finish_key(s:ints) -> ints =
  let klen = r(s, 72) in
  let mask = r(s, 560) in
  let err0 = r(s, 71) in
  let seen0 = r(s, 73) in
  let kid = match_key(s, klen) in
  let bit = key_bit(kid) in
  let dup = (bit > 0 && bit_set(mask, bit) == 1) ? 1 : 0 in
  let err = (klen == 0 || kid < 0) ? 3 : (dup == 1) ? 2 : err0 in
  let pbit = (err == 0) ? bit : 0 in
  let nseen = (err == 0) ? 1 : seen0 in
  let s1 = w(s, 71, err) in
  let s2 = w(s1, 572, pbit) in
  let s3 = w(s2, 73, nseen) in
  let s4 = w(s3, 72, 0) in
  w(s4, 70, 2);

fn push_key_byte(s:ints, b:int) -> ints =
  let klen = r(s, 72) in
  let err0 = r(s, 71) in
  let bad = (klen >= 60 || is_key_char(b) == 0) ? 1 : 0 in
  let nerr = (bad == 1) ? 4 : err0 in
  let pos = (klen < 60) ? (128 + klen) : 188 in
  let nklen = (klen < 60) ? (klen + 1) : klen in
  let s1 = w(s, 71, nerr) in
  let s2 = w(s1, pos, b) in
  w(s2, 72, nklen);

fn start_key(s:ints, b:int) -> ints =
  let s1 = w(s, 70, 1) in
  push_key_byte(s1, b);

fn handle_nl(s:ints) -> ints =
  let st = r(s, 70) in
  let err0 = r(s, 71) in
  let err = (st == 1) ? 5 : err0 in
  let s1 = w(s, 71, err) in
  let s2 = commit_pending(s1) in
  let s3 = w(s2, 70, 0) in
  let s4 = w(s3, 72, 0) in
  w(s4, 76, 0);

fn step_state0(s:ints, b:int) -> ints =
  let seen = r(s, 73) in
  (b == 35) ? w(s, 70, 3) :
  (b == 32) ? ((seen == 1) ? w(s, 70, 4) : set_err(s, 7)) :
  (is_key_char(b) == 1) ? start_key(s, b) :
  set_err(s, 8);

fn step_state1(s:ints, b:int) -> ints =
  (b == 58) ? finish_key(s) :
  (is_key_char(b) == 1) ? push_key_byte(s, b) :
  set_err(s, 9);

fn step_byte(s:ints, b:int) -> ints =
  let st = r(s, 70) in
  let prev_cr = r(s, 76) in
  (prev_cr == 1 && b != 10) ? set_err(s, 6) :
  (is_ctrl_bad(b) == 1) ? set_err(s, 1) :
  (b == 13) ? w(s, 76, 1) :
  (b == 10) ? handle_nl(s) :
  (st == 3) ? s :
  (st == 0) ? step_state0(s, b) :
  (st == 1) ? step_state1(s, b) :
  (b == 35) ? w(s, 70, 3) : s;

fn parse_step(s:ints, i:int, p:int) -> ints =
  let err = r(s, 71) in
  let b = r(s, 256 + i) in
  (err != 0) ? s : step_byte(s, b);

fn reset_state(s:ints, n:int) -> ints =
  let s1 = w(s, 70, 0) in
  let s2 = w(s1, 71, 0) in
  let s3 = w(s2, 72, 0) in
  let s4 = w(s3, 73, 0) in
  let s5 = w(s4, 74, n) in
  let s6 = w(s5, 75, 0) in
  let s7 = w(s6, 76, 0) in
  let s8 = w(s7, 560, 0) in
  w(s8, 572, 0);

fn run_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let rs = reset_state(s, n) in
  let ps = iterate(parse_step, n, rs, 0) in
  let ps2 = commit_pending(ps) in
  let err = r(ps2, 71) in
  let st = r(ps2, 70) in
  let seen = r(ps2, 73) in
  let pcr = r(ps2, 76) in
  let got = (err == 0 && pcr == 0 && st != 1 && seen == 1) ? 1 : 0 in
  let ok = (got == exp) ? 1 : 0 in
  w(ps2, idx, ok);

fn sum_step(s:ints, i:int, p:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn load_c0(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  w(t10, 267, 10);

fn load_c1(s:ints) -> ints =
  let t0 = w(s, 256, 102) in
  let t1 = w(t0, 257, 111) in
  let t2 = w(t1, 258, 114) in
  let t3 = w(t2, 259, 109) in
  let t4 = w(t3, 260, 77) in
  let t5 = w(t4, 261, 111) in
  let t6 = w(t5, 262, 100) in
  let t7 = w(t6, 263, 101) in
  let t8 = w(t7, 264, 58) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 111) in
  let t11 = w(t10, 267, 110) in
  w(t11, 268, 10);

fn load_c2(s:ints) -> ints =
  let t0 = w(s, 256, 99) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 99) in
  let t3 = w(t2, 259, 104) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  w(t10, 267, 10);

fn load_c3(s:ints) -> ints =
  let t0 = w(s, 256, 112) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 111) in
  let t3 = w(t2, 259, 103) in
  let t4 = w(t3, 260, 114) in
  let t5 = w(t4, 261, 101) in
  let t6 = w(t5, 262, 115) in
  let t7 = w(t6, 263, 115) in
  let t8 = w(t7, 264, 66) in
  let t9 = w(t8, 265, 97) in
  let t10 = w(t9, 266, 114) in
  let t11 = w(t10, 267, 68) in
  let t12 = w(t11, 268, 101) in
  let t13 = w(t12, 269, 108) in
  let t14 = w(t13, 270, 97) in
  let t15 = w(t14, 271, 121) in
  let t16 = w(t15, 272, 58) in
  let t17 = w(t16, 273, 32) in
  let t18 = w(t17, 274, 53) in
  let t19 = w(t18, 275, 48) in
  let t20 = w(t19, 276, 48) in
  w(t20, 277, 10);

fn load_c4(s:ints) -> ints =
  let t0 = w(s, 256, 115) in
  let t1 = w(t0, 257, 116) in
  let t2 = w(t1, 258, 114) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 97) in
  let t5 = w(t4, 261, 109) in
  let t6 = w(t5, 262, 58) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 110) in
  let t10 = w(t9, 266, 97) in
  let t11 = w(t10, 267, 98) in
  let t12 = w(t11, 268, 108) in
  let t13 = w(t12, 269, 101) in
  let t14 = w(t13, 270, 100) in
  w(t14, 271, 10);

fn load_c5(s:ints) -> ints =
  let t0 = w(s, 256, 102) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 97) in
  let t3 = w(t2, 259, 109) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 101) in
  let t8 = w(t7, 264, 110) in
  let t9 = w(t8, 265, 97) in
  let t10 = w(t9, 266, 98) in
  let t11 = w(t10, 267, 108) in
  let t12 = w(t11, 268, 101) in
  let t13 = w(t12, 269, 100) in
  w(t13, 270, 10);

fn load_c6(s:ints) -> ints =
  let t0 = w(s, 256, 112) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 101) in
  let t3 = w(t2, 259, 102) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 116) in
  let t6 = w(t5, 262, 99) in
  let t7 = w(t6, 263, 104) in
  let t8 = w(t7, 264, 58) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 116) in
  let t11 = w(t10, 267, 114) in
  let t12 = w(t11, 268, 117) in
  let t13 = w(t12, 269, 101) in
  w(t13, 270, 10);

fn load_c7(s:ints) -> ints =
  let t0 = w(s, 256, 114) in
  let t1 = w(t0, 257, 101) in
  let t2 = w(t1, 258, 102) in
  let t3 = w(t2, 259, 114) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 115) in
  let t6 = w(t5, 262, 104) in
  let t7 = w(t6, 263, 77) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 116) in
  let t10 = w(t9, 266, 104) in
  let t11 = w(t10, 267, 111) in
  let t12 = w(t11, 268, 100) in
  let t13 = w(t12, 269, 58) in
  let t14 = w(t13, 270, 32) in
  let t15 = w(t14, 271, 109) in
  let t16 = w(t15, 272, 111) in
  let t17 = w(t16, 273, 114) in
  let t18 = w(t17, 274, 112) in
  let t19 = w(t18, 275, 104) in
  w(t19, 276, 10);

fn load_c8(s:ints) -> ints =
  let t0 = w(s, 256, 114) in
  let t1 = w(t0, 257, 101) in
  let t2 = w(t1, 258, 102) in
  let t3 = w(t2, 259, 114) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 115) in
  let t6 = w(t5, 262, 104) in
  let t7 = w(t6, 263, 83) in
  let t8 = w(t7, 264, 99) in
  let t9 = w(t8, 265, 114) in
  let t10 = w(t9, 266, 111) in
  let t11 = w(t10, 267, 108) in
  let t12 = w(t11, 268, 108) in
  let t13 = w(t12, 269, 58) in
  let t14 = w(t13, 270, 32) in
  let t15 = w(t14, 271, 112) in
  let t16 = w(t15, 272, 114) in
  let t17 = w(t16, 273, 101) in
  let t18 = w(t17, 274, 115) in
  let t19 = w(t18, 275, 101) in
  let t20 = w(t19, 276, 114) in
  let t21 = w(t20, 277, 118) in
  let t22 = w(t21, 278, 101) in
  w(t22, 279, 10);

fn load_c9(s:ints) -> ints =
  let t0 = w(s, 256, 109) in
  let t1 = w(t0, 257, 111) in
  let t2 = w(t1, 258, 114) in
  let t3 = w(t2, 259, 112) in
  let t4 = w(t3, 260, 104) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 105) in
  let t8 = w(t7, 264, 100) in
  let t9 = w(t8, 265, 105) in
  let t10 = w(t9, 266, 111) in
  let t11 = w(t10, 267, 109) in
  let t12 = w(t11, 268, 111) in
  let t13 = w(t12, 269, 114) in
  let t14 = w(t13, 270, 112) in
  let t15 = w(t14, 271, 104) in
  w(t15, 272, 10);

fn load_c10(s:ints) -> ints =
  let t0 = w(s, 256, 112) in
  let t1 = w(t0, 257, 108) in
  let t2 = w(t1, 258, 117) in
  let t3 = w(t2, 259, 103) in
  let t4 = w(t3, 260, 105) in
  let t5 = w(t4, 261, 110) in
  let t6 = w(t5, 262, 115) in
  let t7 = w(t6, 263, 58) in
  let t8 = w(t7, 264, 32) in
  let t9 = w(t8, 265, 110) in
  let t10 = w(t9, 266, 111) in
  let t11 = w(t10, 267, 110) in
  let t12 = w(t11, 268, 101) in
  w(t12, 269, 10);

fn load_c11(s:ints) -> ints =
  let t0 = w(s, 256, 109) in
  let t1 = w(t0, 257, 105) in
  let t2 = w(t1, 258, 110) in
  let t3 = w(t2, 259, 105) in
  let t4 = w(t3, 260, 102) in
  let t5 = w(t4, 261, 121) in
  let t6 = w(t5, 262, 58) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 116) in
  let t9 = w(t8, 265, 114) in
  let t10 = w(t9, 266, 117) in
  let t11 = w(t10, 267, 101) in
  w(t11, 268, 10);

fn load_c12(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 102) in
  let t8 = w(t7, 264, 97) in
  let t9 = w(t8, 265, 108) in
  let t10 = w(t9, 266, 115) in
  let t11 = w(t10, 267, 101) in
  let t12 = w(t11, 268, 13) in
  let t13 = w(t12, 269, 10) in
  let t14 = w(t13, 270, 99) in
  let t15 = w(t14, 271, 97) in
  let t16 = w(t15, 272, 99) in
  let t17 = w(t16, 273, 104) in
  let t18 = w(t17, 274, 101) in
  let t19 = w(t18, 275, 58) in
  let t20 = w(t19, 276, 32) in
  let t21 = w(t20, 277, 102) in
  let t22 = w(t21, 278, 97) in
  let t23 = w(t22, 279, 108) in
  let t24 = w(t23, 280, 115) in
  let t25 = w(t24, 281, 101) in
  let t26 = w(t25, 282, 13) in
  w(t26, 283, 10);

fn load_c13(s:ints) -> ints =
  let t0 = w(s, 256, 35) in
  let t1 = w(t0, 257, 32) in
  let t2 = w(t1, 258, 116) in
  let t3 = w(t2, 259, 117) in
  let t4 = w(t3, 260, 114) in
  let t5 = w(t4, 261, 98) in
  let t6 = w(t5, 262, 111) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 99) in
  let t9 = w(t8, 265, 111) in
  let t10 = w(t9, 266, 110) in
  let t11 = w(t10, 267, 102) in
  let t12 = w(t11, 268, 105) in
  let t13 = w(t12, 269, 103) in
  let t14 = w(t13, 270, 32) in
  let t15 = w(t14, 271, 99) in
  let t16 = w(t15, 272, 111) in
  let t17 = w(t16, 273, 109) in
  let t18 = w(t17, 274, 109) in
  let t19 = w(t18, 275, 101) in
  let t20 = w(t19, 276, 110) in
  let t21 = w(t20, 277, 116) in
  let t22 = w(t21, 278, 10) in
  let t23 = w(t22, 279, 112) in
  let t24 = w(t23, 280, 114) in
  let t25 = w(t24, 281, 111) in
  let t26 = w(t25, 282, 103) in
  let t27 = w(t26, 283, 114) in
  let t28 = w(t27, 284, 101) in
  let t29 = w(t28, 285, 115) in
  let t30 = w(t29, 286, 115) in
  let t31 = w(t30, 287, 66) in
  let t32 = w(t31, 288, 97) in
  let t33 = w(t32, 289, 114) in
  let t34 = w(t33, 290, 68) in
  let t35 = w(t34, 291, 101) in
  let t36 = w(t35, 292, 108) in
  let t37 = w(t36, 293, 97) in
  let t38 = w(t37, 294, 121) in
  let t39 = w(t38, 295, 58) in
  let t40 = w(t39, 296, 32) in
  let t41 = w(t40, 297, 50) in
  let t42 = w(t41, 298, 53) in
  let t43 = w(t42, 299, 48) in
  w(t43, 300, 10);

fn load_c14(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 10) in
  let t12 = w(t11, 268, 10) in
  let t13 = w(t12, 269, 32) in
  let t14 = w(t13, 270, 32) in
  let t15 = w(t14, 271, 35) in
  let t16 = w(t15, 272, 32) in
  let t17 = w(t16, 273, 105) in
  let t18 = w(t17, 274, 110) in
  let t19 = w(t18, 275, 100) in
  let t20 = w(t19, 276, 101) in
  let t21 = w(t20, 277, 110) in
  let t22 = w(t21, 278, 116) in
  let t23 = w(t22, 279, 101) in
  let t24 = w(t23, 280, 100) in
  let t25 = w(t24, 281, 32) in
  let t26 = w(t25, 282, 99) in
  let t27 = w(t26, 283, 111) in
  let t28 = w(t27, 284, 109) in
  let t29 = w(t28, 285, 109) in
  let t30 = w(t29, 286, 101) in
  let t31 = w(t30, 287, 110) in
  let t32 = w(t31, 288, 116) in
  let t33 = w(t32, 289, 10) in
  let t34 = w(t33, 290, 109) in
  let t35 = w(t34, 291, 105) in
  let t36 = w(t35, 292, 110) in
  let t37 = w(t36, 293, 105) in
  let t38 = w(t37, 294, 102) in
  let t39 = w(t38, 295, 121) in
  let t40 = w(t39, 296, 58) in
  let t41 = w(t40, 297, 32) in
  let t42 = w(t41, 298, 102) in
  let t43 = w(t42, 299, 97) in
  let t44 = w(t43, 300, 108) in
  let t45 = w(t44, 301, 115) in
  let t46 = w(t45, 302, 101) in
  w(t46, 303, 10);

fn load_c15(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 10) in
  let t12 = w(t11, 268, 102) in
  let t13 = w(t12, 269, 111) in
  let t14 = w(t13, 270, 114) in
  let t15 = w(t14, 271, 109) in
  let t16 = w(t15, 272, 77) in
  let t17 = w(t16, 273, 111) in
  let t18 = w(t17, 274, 100) in
  let t19 = w(t18, 275, 101) in
  let t20 = w(t19, 276, 58) in
  let t21 = w(t20, 277, 32) in
  let t22 = w(t21, 278, 111) in
  let t23 = w(t22, 279, 112) in
  let t24 = w(t23, 280, 116) in
  let t25 = w(t24, 281, 105) in
  let t26 = w(t25, 282, 110) in
  let t27 = w(t26, 283, 10) in
  let t28 = w(t27, 284, 99) in
  let t29 = w(t28, 285, 97) in
  let t30 = w(t29, 286, 99) in
  let t31 = w(t30, 287, 104) in
  let t32 = w(t31, 288, 101) in
  let t33 = w(t32, 289, 58) in
  let t34 = w(t33, 290, 32) in
  let t35 = w(t34, 291, 116) in
  let t36 = w(t35, 292, 114) in
  let t37 = w(t36, 293, 117) in
  let t38 = w(t37, 294, 101) in
  w(t38, 295, 10);

fn load_c16(s:ints) -> ints =
  let t0 = w(s, 256, 115) in
  let t1 = w(t0, 257, 116) in
  let t2 = w(t1, 258, 114) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 97) in
  let t5 = w(t4, 261, 109) in
  let t6 = w(t5, 262, 58) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 111) in
  let t9 = w(t8, 265, 110) in
  let t10 = w(t9, 266, 10) in
  let t11 = w(t10, 267, 102) in
  let t12 = w(t11, 268, 114) in
  let t13 = w(t12, 269, 97) in
  let t14 = w(t13, 270, 109) in
  let t15 = w(t14, 271, 101) in
  let t16 = w(t15, 272, 58) in
  let t17 = w(t16, 273, 32) in
  let t18 = w(t17, 274, 111) in
  let t19 = w(t18, 275, 110) in
  let t20 = w(t19, 276, 10) in
  let t21 = w(t20, 277, 112) in
  let t22 = w(t21, 278, 114) in
  let t23 = w(t22, 279, 101) in
  let t24 = w(t23, 280, 102) in
  let t25 = w(t24, 281, 101) in
  let t26 = w(t25, 282, 116) in
  let t27 = w(t26, 283, 99) in
  let t28 = w(t27, 284, 104) in
  let t29 = w(t28, 285, 58) in
  let t30 = w(t29, 286, 32) in
  let t31 = w(t30, 287, 102) in
  let t32 = w(t31, 288, 97) in
  let t33 = w(t32, 289, 108) in
  let t34 = w(t33, 290, 115) in
  let t35 = w(t34, 291, 101) in
  w(t35, 292, 10);

fn load_c17(s:ints) -> ints =
  let t0 = w(s, 256, 114) in
  let t1 = w(t0, 257, 101) in
  let t2 = w(t1, 258, 102) in
  let t3 = w(t2, 259, 114) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 115) in
  let t6 = w(t5, 262, 104) in
  let t7 = w(t6, 263, 77) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 116) in
  let t10 = w(t9, 266, 104) in
  let t11 = w(t10, 267, 111) in
  let t12 = w(t11, 268, 100) in
  let t13 = w(t12, 269, 58) in
  let t14 = w(t13, 270, 32) in
  let t15 = w(t14, 271, 114) in
  let t16 = w(t15, 272, 101) in
  let t17 = w(t16, 273, 112) in
  let t18 = w(t17, 274, 108) in
  let t19 = w(t18, 275, 97) in
  let t20 = w(t19, 276, 99) in
  let t21 = w(t20, 277, 101) in
  let t22 = w(t21, 278, 10) in
  let t23 = w(t22, 279, 114) in
  let t24 = w(t23, 280, 101) in
  let t25 = w(t24, 281, 102) in
  let t26 = w(t25, 282, 114) in
  let t27 = w(t26, 283, 101) in
  let t28 = w(t27, 284, 115) in
  let t29 = w(t28, 285, 104) in
  let t30 = w(t29, 286, 83) in
  let t31 = w(t30, 287, 99) in
  let t32 = w(t31, 288, 114) in
  let t33 = w(t32, 289, 111) in
  let t34 = w(t33, 290, 108) in
  let t35 = w(t34, 291, 108) in
  let t36 = w(t35, 292, 58) in
  let t37 = w(t36, 293, 32) in
  let t38 = w(t37, 294, 114) in
  let t39 = w(t38, 295, 101) in
  let t40 = w(t39, 296, 115) in
  let t41 = w(t40, 297, 101) in
  let t42 = w(t41, 298, 116) in
  let t43 = w(t42, 299, 10) in
  let t44 = w(t43, 300, 109) in
  let t45 = w(t44, 301, 111) in
  let t46 = w(t45, 302, 114) in
  let t47 = w(t46, 303, 112) in
  let t48 = w(t47, 304, 104) in
  let t49 = w(t48, 305, 58) in
  let t50 = w(t49, 306, 32) in
  let t51 = w(t50, 307, 111) in
  let t52 = w(t51, 308, 110) in
  w(t52, 309, 10);

fn load_c18(s:ints) -> ints =
  let t0 = w(s, 256, 112) in
  let t1 = w(t0, 257, 108) in
  let t2 = w(t1, 258, 117) in
  let t3 = w(t2, 259, 103) in
  let t4 = w(t3, 260, 105) in
  let t5 = w(t4, 261, 110) in
  let t6 = w(t5, 262, 115) in
  let t7 = w(t6, 263, 58) in
  let t8 = w(t7, 264, 32) in
  let t9 = w(t8, 265, 97) in
  let t10 = w(t9, 266, 108) in
  let t11 = w(t10, 267, 108) in
  let t12 = w(t11, 268, 10) in
  let t13 = w(t12, 269, 109) in
  let t14 = w(t13, 270, 105) in
  let t15 = w(t14, 271, 110) in
  let t16 = w(t15, 272, 105) in
  let t17 = w(t16, 273, 102) in
  let t18 = w(t17, 274, 121) in
  let t19 = w(t18, 275, 58) in
  let t20 = w(t19, 276, 32) in
  let t21 = w(t20, 277, 116) in
  let t22 = w(t21, 278, 114) in
  let t23 = w(t22, 279, 117) in
  let t24 = w(t23, 280, 101) in
  let t25 = w(t24, 281, 10) in
  let t26 = w(t25, 282, 100) in
  let t27 = w(t26, 283, 114) in
  let t28 = w(t27, 284, 105) in
  let t29 = w(t28, 285, 118) in
  let t30 = w(t29, 286, 101) in
  let t31 = w(t30, 287, 58) in
  let t32 = w(t31, 288, 32) in
  let t33 = w(t32, 289, 116) in
  let t34 = w(t33, 290, 114) in
  let t35 = w(t34, 291, 117) in
  let t36 = w(t35, 292, 101) in
  w(t36, 293, 10);

fn load_c19(s:ints) -> ints =
  let t0 = w(s, 256, 112) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 111) in
  let t3 = w(t2, 259, 103) in
  let t4 = w(t3, 260, 114) in
  let t5 = w(t4, 261, 101) in
  let t6 = w(t5, 262, 115) in
  let t7 = w(t6, 263, 115) in
  let t8 = w(t7, 264, 66) in
  let t9 = w(t8, 265, 97) in
  let t10 = w(t9, 266, 114) in
  let t11 = w(t10, 267, 68) in
  let t12 = w(t11, 268, 101) in
  let t13 = w(t12, 269, 108) in
  let t14 = w(t13, 270, 97) in
  let t15 = w(t14, 271, 121) in
  let t16 = w(t15, 272, 58) in
  let t17 = w(t16, 273, 32) in
  let t18 = w(t17, 274, 49) in
  let t19 = w(t18, 275, 48) in
  let t20 = w(t19, 276, 48) in
  let t21 = w(t20, 277, 10) in
  let t22 = w(t21, 278, 102) in
  let t23 = w(t22, 279, 111) in
  let t24 = w(t23, 280, 114) in
  let t25 = w(t24, 281, 109) in
  let t26 = w(t25, 282, 77) in
  let t27 = w(t26, 283, 111) in
  let t28 = w(t27, 284, 100) in
  let t29 = w(t28, 285, 101) in
  let t30 = w(t29, 286, 58) in
  let t31 = w(t30, 287, 32) in
  let t32 = w(t31, 288, 111) in
  let t33 = w(t32, 289, 102) in
  let t34 = w(t33, 290, 102) in
  let t35 = w(t34, 291, 10) in
  let t36 = w(t35, 292, 99) in
  let t37 = w(t36, 293, 97) in
  let t38 = w(t37, 294, 99) in
  let t39 = w(t38, 295, 104) in
  let t40 = w(t39, 296, 101) in
  let t41 = w(t40, 297, 58) in
  let t42 = w(t41, 298, 32) in
  let t43 = w(t42, 299, 116) in
  let t44 = w(t43, 300, 114) in
  let t45 = w(t44, 301, 117) in
  let t46 = w(t45, 302, 101) in
  w(t46, 303, 10);

fn load_c20(s:ints) -> ints =
  s;

fn load_c21(s:ints) -> ints =
  let t0 = w(s, 256, 35) in
  let t1 = w(t0, 257, 32) in
  let t2 = w(t1, 258, 99) in
  let t3 = w(t2, 259, 111) in
  let t4 = w(t3, 260, 109) in
  let t5 = w(t4, 261, 109) in
  let t6 = w(t5, 262, 101) in
  let t7 = w(t6, 263, 110) in
  let t8 = w(t7, 264, 116) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 111) in
  let t11 = w(t10, 267, 110) in
  let t12 = w(t11, 268, 108) in
  let t13 = w(t12, 269, 121) in
  w(t13, 270, 10);

fn load_c22(s:ints) -> ints =
  let t0 = w(s, 256, 32) in
  let t1 = w(t0, 257, 32) in
  let t2 = w(t1, 258, 32) in
  w(t2, 259, 10);

fn load_c23(s:ints) -> ints =
  let t0 = w(s, 256, 117) in
  let t1 = w(t0, 257, 110) in
  let t2 = w(t1, 258, 107) in
  let t3 = w(t2, 259, 110) in
  let t4 = w(t3, 260, 111) in
  let t5 = w(t4, 261, 119) in
  let t6 = w(t5, 262, 110) in
  let t7 = w(t6, 263, 75) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 121) in
  let t10 = w(t9, 266, 58) in
  let t11 = w(t10, 267, 32) in
  let t12 = w(t11, 268, 118) in
  let t13 = w(t12, 269, 97) in
  let t14 = w(t13, 270, 108) in
  w(t14, 271, 10);

fn load_c24(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 10) in
  let t12 = w(t11, 268, 100) in
  let t13 = w(t12, 269, 114) in
  let t14 = w(t13, 270, 105) in
  let t15 = w(t14, 271, 118) in
  let t16 = w(t15, 272, 101) in
  let t17 = w(t16, 273, 58) in
  let t18 = w(t17, 274, 32) in
  let t19 = w(t18, 275, 102) in
  let t20 = w(t19, 276, 97) in
  let t21 = w(t20, 277, 108) in
  let t22 = w(t21, 278, 115) in
  let t23 = w(t22, 279, 101) in
  w(t23, 280, 10);

fn load_c25(s:ints) -> ints =
  let t0 = w(s, 256, 102) in
  let t1 = w(t0, 257, 111) in
  let t2 = w(t1, 258, 114) in
  let t3 = w(t2, 259, 109) in
  let t4 = w(t3, 260, 77) in
  let t5 = w(t4, 261, 111) in
  let t6 = w(t5, 262, 100) in
  let t7 = w(t6, 263, 101) in
  let t8 = w(t7, 264, 58) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 111) in
  let t11 = w(t10, 267, 110) in
  let t12 = w(t11, 268, 10) in
  let t13 = w(t12, 269, 102) in
  let t14 = w(t13, 270, 111) in
  let t15 = w(t14, 271, 114) in
  let t16 = w(t15, 272, 109) in
  let t17 = w(t16, 273, 77) in
  let t18 = w(t17, 274, 111) in
  let t19 = w(t18, 275, 100) in
  let t20 = w(t19, 276, 101) in
  let t21 = w(t20, 277, 58) in
  let t22 = w(t21, 278, 32) in
  let t23 = w(t22, 279, 111) in
  let t24 = w(t23, 280, 102) in
  let t25 = w(t24, 281, 102) in
  w(t25, 282, 10);

fn load_c26(s:ints) -> ints =
  let t0 = w(s, 256, 99) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 99) in
  let t3 = w(t2, 259, 104) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 10) in
  let t12 = w(t11, 268, 99) in
  let t13 = w(t12, 269, 97) in
  let t14 = w(t13, 270, 99) in
  let t15 = w(t14, 271, 104) in
  let t16 = w(t15, 272, 101) in
  let t17 = w(t16, 273, 58) in
  let t18 = w(t17, 274, 32) in
  let t19 = w(t18, 275, 102) in
  let t20 = w(t19, 276, 97) in
  let t21 = w(t20, 277, 108) in
  let t22 = w(t21, 278, 115) in
  let t23 = w(t22, 279, 101) in
  w(t23, 280, 10);

fn load_c27(s:ints) -> ints =
  let t0 = w(s, 256, 112) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 111) in
  let t3 = w(t2, 259, 103) in
  let t4 = w(t3, 260, 114) in
  let t5 = w(t4, 261, 101) in
  let t6 = w(t5, 262, 115) in
  let t7 = w(t6, 263, 115) in
  let t8 = w(t7, 264, 66) in
  let t9 = w(t8, 265, 97) in
  let t10 = w(t9, 266, 114) in
  let t11 = w(t10, 267, 68) in
  let t12 = w(t11, 268, 101) in
  let t13 = w(t12, 269, 108) in
  let t14 = w(t13, 270, 97) in
  let t15 = w(t14, 271, 121) in
  let t16 = w(t15, 272, 58) in
  let t17 = w(t16, 273, 32) in
  let t18 = w(t17, 274, 49) in
  let t19 = w(t18, 275, 10) in
  let t20 = w(t19, 276, 112) in
  let t21 = w(t20, 277, 114) in
  let t22 = w(t21, 278, 111) in
  let t23 = w(t22, 279, 103) in
  let t24 = w(t23, 280, 114) in
  let t25 = w(t24, 281, 101) in
  let t26 = w(t25, 282, 115) in
  let t27 = w(t26, 283, 115) in
  let t28 = w(t27, 284, 66) in
  let t29 = w(t28, 285, 97) in
  let t30 = w(t29, 286, 114) in
  let t31 = w(t30, 287, 68) in
  let t32 = w(t31, 288, 101) in
  let t33 = w(t32, 289, 108) in
  let t34 = w(t33, 290, 97) in
  let t35 = w(t34, 291, 121) in
  let t36 = w(t35, 292, 58) in
  let t37 = w(t36, 293, 32) in
  let t38 = w(t37, 294, 50) in
  w(t38, 295, 10);

fn load_c28(s:ints) -> ints =
  let t0 = w(s, 256, 115) in
  let t1 = w(t0, 257, 116) in
  let t2 = w(t1, 258, 114) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 97) in
  let t5 = w(t4, 261, 109) in
  let t6 = w(t5, 262, 58) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 111) in
  let t9 = w(t8, 265, 110) in
  let t10 = w(t9, 266, 10) in
  let t11 = w(t10, 267, 115) in
  let t12 = w(t11, 268, 116) in
  let t13 = w(t12, 269, 114) in
  let t14 = w(t13, 270, 101) in
  let t15 = w(t14, 271, 97) in
  let t16 = w(t15, 272, 109) in
  let t17 = w(t16, 273, 58) in
  let t18 = w(t17, 274, 32) in
  let t19 = w(t18, 275, 111) in
  let t20 = w(t19, 276, 102) in
  let t21 = w(t20, 277, 102) in
  w(t21, 278, 10);

fn load_c29(s:ints) -> ints =
  let t0 = w(s, 256, 102) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 97) in
  let t3 = w(t2, 259, 109) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 111) in
  let t8 = w(t7, 264, 110) in
  let t9 = w(t8, 265, 10) in
  let t10 = w(t9, 266, 102) in
  let t11 = w(t10, 267, 114) in
  let t12 = w(t11, 268, 97) in
  let t13 = w(t12, 269, 109) in
  let t14 = w(t13, 270, 101) in
  let t15 = w(t14, 271, 58) in
  let t16 = w(t15, 272, 32) in
  let t17 = w(t16, 273, 111) in
  let t18 = w(t17, 274, 102) in
  let t19 = w(t18, 275, 102) in
  w(t19, 276, 10);

fn load_c30(s:ints) -> ints =
  let t0 = w(s, 256, 112) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 101) in
  let t3 = w(t2, 259, 102) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 116) in
  let t6 = w(t5, 262, 99) in
  let t7 = w(t6, 263, 104) in
  let t8 = w(t7, 264, 58) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 116) in
  let t11 = w(t10, 267, 114) in
  let t12 = w(t11, 268, 117) in
  let t13 = w(t12, 269, 101) in
  let t14 = w(t13, 270, 10) in
  let t15 = w(t14, 271, 112) in
  let t16 = w(t15, 272, 114) in
  let t17 = w(t16, 273, 101) in
  let t18 = w(t17, 274, 102) in
  let t19 = w(t18, 275, 101) in
  let t20 = w(t19, 276, 116) in
  let t21 = w(t20, 277, 99) in
  let t22 = w(t21, 278, 104) in
  let t23 = w(t22, 279, 58) in
  let t24 = w(t23, 280, 32) in
  let t25 = w(t24, 281, 102) in
  let t26 = w(t25, 282, 97) in
  let t27 = w(t26, 283, 108) in
  let t28 = w(t27, 284, 115) in
  let t29 = w(t28, 285, 101) in
  w(t29, 286, 10);

fn load_c31(s:ints) -> ints =
  let t0 = w(s, 256, 114) in
  let t1 = w(t0, 257, 101) in
  let t2 = w(t1, 258, 102) in
  let t3 = w(t2, 259, 114) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 115) in
  let t6 = w(t5, 262, 104) in
  let t7 = w(t6, 263, 77) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 116) in
  let t10 = w(t9, 266, 104) in
  let t11 = w(t10, 267, 111) in
  let t12 = w(t11, 268, 100) in
  let t13 = w(t12, 269, 58) in
  let t14 = w(t13, 270, 32) in
  let t15 = w(t14, 271, 109) in
  let t16 = w(t15, 272, 111) in
  let t17 = w(t16, 273, 114) in
  let t18 = w(t17, 274, 112) in
  let t19 = w(t18, 275, 104) in
  let t20 = w(t19, 276, 10) in
  let t21 = w(t20, 277, 114) in
  let t22 = w(t21, 278, 101) in
  let t23 = w(t22, 279, 102) in
  let t24 = w(t23, 280, 114) in
  let t25 = w(t24, 281, 101) in
  let t26 = w(t25, 282, 115) in
  let t27 = w(t26, 283, 104) in
  let t28 = w(t27, 284, 77) in
  let t29 = w(t28, 285, 101) in
  let t30 = w(t29, 286, 116) in
  let t31 = w(t30, 287, 104) in
  let t32 = w(t31, 288, 111) in
  let t33 = w(t32, 289, 100) in
  let t34 = w(t33, 290, 58) in
  let t35 = w(t34, 291, 32) in
  let t36 = w(t35, 292, 114) in
  let t37 = w(t36, 293, 101) in
  let t38 = w(t37, 294, 112) in
  let t39 = w(t38, 295, 108) in
  let t40 = w(t39, 296, 97) in
  let t41 = w(t40, 297, 99) in
  let t42 = w(t41, 298, 101) in
  w(t42, 299, 10);

fn load_c32(s:ints) -> ints =
  let t0 = w(s, 256, 114) in
  let t1 = w(t0, 257, 101) in
  let t2 = w(t1, 258, 102) in
  let t3 = w(t2, 259, 114) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 115) in
  let t6 = w(t5, 262, 104) in
  let t7 = w(t6, 263, 83) in
  let t8 = w(t7, 264, 99) in
  let t9 = w(t8, 265, 114) in
  let t10 = w(t9, 266, 111) in
  let t11 = w(t10, 267, 108) in
  let t12 = w(t11, 268, 108) in
  let t13 = w(t12, 269, 58) in
  let t14 = w(t13, 270, 32) in
  let t15 = w(t14, 271, 112) in
  let t16 = w(t15, 272, 114) in
  let t17 = w(t16, 273, 101) in
  let t18 = w(t17, 274, 115) in
  let t19 = w(t18, 275, 101) in
  let t20 = w(t19, 276, 114) in
  let t21 = w(t20, 277, 118) in
  let t22 = w(t21, 278, 101) in
  let t23 = w(t22, 279, 10) in
  let t24 = w(t23, 280, 114) in
  let t25 = w(t24, 281, 101) in
  let t26 = w(t25, 282, 102) in
  let t27 = w(t26, 283, 114) in
  let t28 = w(t27, 284, 101) in
  let t29 = w(t28, 285, 115) in
  let t30 = w(t29, 286, 104) in
  let t31 = w(t30, 287, 83) in
  let t32 = w(t31, 288, 99) in
  let t33 = w(t32, 289, 114) in
  let t34 = w(t33, 290, 111) in
  let t35 = w(t34, 291, 108) in
  let t36 = w(t35, 292, 108) in
  let t37 = w(t36, 293, 58) in
  let t38 = w(t37, 294, 32) in
  let t39 = w(t38, 295, 114) in
  let t40 = w(t39, 296, 101) in
  let t41 = w(t40, 297, 115) in
  let t42 = w(t41, 298, 101) in
  let t43 = w(t42, 299, 116) in
  w(t43, 300, 10);

fn load_c33(s:ints) -> ints =
  let t0 = w(s, 256, 109) in
  let t1 = w(t0, 257, 111) in
  let t2 = w(t1, 258, 114) in
  let t3 = w(t2, 259, 112) in
  let t4 = w(t3, 260, 104) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 111) in
  let t8 = w(t7, 264, 110) in
  let t9 = w(t8, 265, 10) in
  let t10 = w(t9, 266, 109) in
  let t11 = w(t10, 267, 111) in
  let t12 = w(t11, 268, 114) in
  let t13 = w(t12, 269, 112) in
  let t14 = w(t13, 270, 104) in
  let t15 = w(t14, 271, 58) in
  let t16 = w(t15, 272, 32) in
  let t17 = w(t16, 273, 111) in
  let t18 = w(t17, 274, 102) in
  let t19 = w(t18, 275, 102) in
  w(t19, 276, 10);

fn load_c34(s:ints) -> ints =
  let t0 = w(s, 256, 112) in
  let t1 = w(t0, 257, 108) in
  let t2 = w(t1, 258, 117) in
  let t3 = w(t2, 259, 103) in
  let t4 = w(t3, 260, 105) in
  let t5 = w(t4, 261, 110) in
  let t6 = w(t5, 262, 115) in
  let t7 = w(t6, 263, 58) in
  let t8 = w(t7, 264, 32) in
  let t9 = w(t8, 265, 97) in
  let t10 = w(t9, 266, 10) in
  let t11 = w(t10, 267, 112) in
  let t12 = w(t11, 268, 108) in
  let t13 = w(t12, 269, 117) in
  let t14 = w(t13, 270, 103) in
  let t15 = w(t14, 271, 105) in
  let t16 = w(t15, 272, 110) in
  let t17 = w(t16, 273, 115) in
  let t18 = w(t17, 274, 58) in
  let t19 = w(t18, 275, 32) in
  let t20 = w(t19, 276, 98) in
  w(t20, 277, 10);

fn load_c35(s:ints) -> ints =
  let t0 = w(s, 256, 109) in
  let t1 = w(t0, 257, 105) in
  let t2 = w(t1, 258, 110) in
  let t3 = w(t2, 259, 105) in
  let t4 = w(t3, 260, 102) in
  let t5 = w(t4, 261, 121) in
  let t6 = w(t5, 262, 58) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 116) in
  let t9 = w(t8, 265, 114) in
  let t10 = w(t9, 266, 117) in
  let t11 = w(t10, 267, 101) in
  let t12 = w(t11, 268, 10) in
  let t13 = w(t12, 269, 109) in
  let t14 = w(t13, 270, 105) in
  let t15 = w(t14, 271, 110) in
  let t16 = w(t15, 272, 105) in
  let t17 = w(t16, 273, 102) in
  let t18 = w(t17, 274, 121) in
  let t19 = w(t18, 275, 58) in
  let t20 = w(t19, 276, 32) in
  let t21 = w(t20, 277, 102) in
  let t22 = w(t21, 278, 97) in
  let t23 = w(t22, 279, 108) in
  let t24 = w(t23, 280, 115) in
  let t25 = w(t24, 281, 101) in
  w(t25, 282, 10);

fn load_c36(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 9) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  w(t10, 267, 10);

fn load_c37(s:ints) -> ints =
  let t0 = w(s, 256, 9) in
  let t1 = w(t0, 257, 100) in
  let t2 = w(t1, 258, 114) in
  let t3 = w(t2, 259, 105) in
  let t4 = w(t3, 260, 118) in
  let t5 = w(t4, 261, 101) in
  let t6 = w(t5, 262, 58) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 116) in
  let t9 = w(t8, 265, 114) in
  let t10 = w(t9, 266, 117) in
  let t11 = w(t10, 267, 101) in
  w(t11, 268, 10);

fn load_c38(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  w(t10, 267, 13);

fn load_c39(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 1) in
  w(t11, 268, 10);

fn load_c40(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 7) in
  w(t11, 268, 10);

fn load_c41(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 127) in
  w(t11, 268, 10);

fn load_c42(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  w(t4, 261, 10);

fn load_c43(s:ints) -> ints =
  let t0 = w(s, 256, 58) in
  let t1 = w(t0, 257, 32) in
  let t2 = w(t1, 258, 116) in
  let t3 = w(t2, 259, 114) in
  let t4 = w(t3, 260, 117) in
  let t5 = w(t4, 261, 101) in
  w(t5, 262, 10);

fn load_c44(s:ints) -> ints =
  let t0 = w(s, 256, 68) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 118) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 58) in
  let t6 = w(t5, 262, 32) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 117) in
  let t10 = w(t9, 266, 101) in
  w(t10, 267, 10);

fn load_c45(s:ints) -> ints =
  let t0 = w(s, 256, 102) in
  let t1 = w(t0, 257, 111) in
  let t2 = w(t1, 258, 114) in
  let t3 = w(t2, 259, 109) in
  let t4 = w(t3, 260, 109) in
  let t5 = w(t4, 261, 111) in
  let t6 = w(t5, 262, 100) in
  let t7 = w(t6, 263, 101) in
  let t8 = w(t7, 264, 58) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 111) in
  let t11 = w(t10, 267, 110) in
  w(t11, 268, 10);

fn load_c46(s:ints) -> ints =
  let t0 = w(s, 256, 77) in
  let t1 = w(t0, 257, 105) in
  let t2 = w(t1, 258, 110) in
  let t3 = w(t2, 259, 105) in
  let t4 = w(t3, 260, 102) in
  let t5 = w(t4, 261, 121) in
  let t6 = w(t5, 262, 58) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 116) in
  let t9 = w(t8, 265, 114) in
  let t10 = w(t9, 266, 117) in
  let t11 = w(t10, 267, 101) in
  w(t11, 268, 10);

fn load_c47(s:ints) -> ints =
  let t0 = w(s, 256, 102) in
  let t1 = w(t0, 257, 111) in
  let t2 = w(t1, 258, 111) in
  let t3 = w(t2, 259, 58) in
  let t4 = w(t3, 260, 32) in
  let t5 = w(t4, 261, 98) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 114) in
  let t8 = w(t7, 264, 10) in
  let t9 = w(t8, 265, 98) in
  let t10 = w(t9, 266, 97) in
  let t11 = w(t10, 267, 122) in
  let t12 = w(t11, 268, 58) in
  let t13 = w(t12, 269, 32) in
  let t14 = w(t13, 270, 113) in
  let t15 = w(t14, 271, 117) in
  let t16 = w(t15, 272, 120) in
  w(t16, 273, 10);

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in let r0 = run_case(l0, 0, 18, 1) in
  let l1 = load_c1(r0) in let r1 = run_case(l1, 1, 18, 1) in
  let l2 = load_c2(r1) in let r2 = run_case(l2, 2, 22, 1) in
  let l3 = load_c3(r2) in let r3 = run_case(l3, 3, 49, 1) in
  let l4 = load_c4(r3) in let r4 = run_case(l4, 4, 35, 1) in
  let l5 = load_c5(r4) in let r5 = run_case(l5, 5, 25, 1) in
  let l6 = load_c6(r5) in let r6 = run_case(l6, 6, 24, 1) in
  let l7 = load_c7(r6) in let r7 = run_case(l7, 7, 35, 1) in
  let l8 = load_c8(r7) in let r8 = run_case(l8, 8, 24, 1) in
  let l9 = load_c9(r8) in let r9 = run_case(l9, 9, 11, 1) in
  let l10 = load_c10(r9) in let r10 = run_case(l10, 10, 14, 1) in
  let l11 = load_c11(r10) in let r11 = run_case(l11, 11, 19, 1) in
  let l12 = load_c12(r11) in let r12 = run_case(l12, 12, 26, 1) in
  let l13 = load_c13(r12) in let r13 = run_case(l13, 13, 29, 1) in
  let l14 = load_c14(r13) in let r14 = run_case(l14, 14, 25, 1) in
  let l15 = load_c15(r14) in let r15 = run_case(l15, 15, 28, 1) in
  let l16 = load_c16(r15) in let r16 = run_case(l16, 16, 40, 1) in
  let l17 = load_c17(r16) in let r17 = run_case(l17, 17, 53, 1) in
  let l18 = load_c18(r17) in let r18 = run_case(l18, 18, 30, 1) in
  let l19 = load_c19(r18) in let r19 = run_case(l19, 19, 27, 1) in
  let l20 = load_c20(r19) in let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in let r21 = run_case(l21, 21, 14, 0) in
  let l22 = load_c22(r21) in let r22 = run_case(l22, 22, 16, 0) in
  let l23 = load_c23(r22) in let r23 = run_case(l23, 23, 16, 0) in
  let l24 = load_c24(r23) in let r24 = run_case(l24, 24, 24, 0) in
  let l25 = load_c25(r24) in let r25 = run_case(l25, 25, 24, 0) in
  let l26 = load_c26(r25) in let r26 = run_case(l26, 26, 34, 0) in
  let l27 = load_c27(r26) in let r27 = run_case(l27, 27, 22, 0) in
  let l28 = load_c28(r27) in let r28 = run_case(l28, 28, 26, 0) in
  let l29 = load_c29(r28) in let r29 = run_case(l29, 29, 28, 0) in
  let l30 = load_c30(r29) in let r30 = run_case(l30, 30, 34, 0) in
  let l31 = load_c31(r30) in let r31 = run_case(l31, 31, 22, 0) in
  let l32 = load_c32(r31) in let r32 = run_case(l32, 32, 16, 0) in
  let l33 = load_c33(r32) in let r33 = run_case(l33, 33, 18, 0) in
  let l34 = load_c34(r33) in let r34 = run_case(l34, 34, 12, 0) in
  let l35 = load_c35(r34) in let r35 = run_case(l35, 35, 11, 0) in
  let l36 = load_c36(r35) in let r36 = run_case(l36, 36, 11, 0) in
  let l37 = load_c37(r36) in let r37 = run_case(l37, 37, 12, 0) in
  let l38 = load_c38(r37) in let r38 = run_case(l38, 38, 12, 0) in
  let l39 = load_c39(r38) in let r39 = run_case(l39, 39, 12, 0) in
  let l40 = load_c40(r39) in let r40 = run_case(l40, 40, 12, 0) in
  let l41 = load_c41(r40) in let r41 = run_case(l41, 41, 8, 0) in
  let l42 = load_c42(r41) in let r42 = run_case(l42, 42, 10, 0) in
  let l43 = load_c43(r42) in let r43 = run_case(l43, 43, 11, 0) in
  let l44 = load_c44(r43) in let r44 = run_case(l44, 44, 14, 0) in
  let l45 = load_c45(r44) in let r45 = run_case(l45, 45, 12, 0) in
  let l46 = load_c46(r45) in let r46 = run_case(l46, 46, 21, 0) in
  let l47 = load_c47(r46) in let r47 = run_case(l47, 47, 25, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0, 0) in
  w(sc1, 61, 48);
