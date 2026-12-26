// Stencil.js Web Components Compiler YAML Config Validator — Pure GS zero-libc ELF64
// Strict top-level YAML allowlist validator: # comments, LF/CRLF, tab & control-byte rejection,
// 12-bit duplicate top-level key mask via staged pending slot (572 -> 560).
// Allowlisted keys: namespace, srcDir, buildDir, outputTargets, plugins, devServer, testing, globalStyle, globalScript, taskQueue, enableCache, minifyJs

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn key_bit(kid:int) -> int =
  (kid == 0) ? 1 : (kid == 1) ? 2 : (kid == 2) ? 4 : (kid == 3) ? 8 :
  (kid == 4) ? 16 : (kid == 5) ? 32 : (kid == 6) ? 64 : (kid == 7) ? 128 :
  (kid == 8) ? 256 : (kid == 9) ? 512 : (kid == 10) ? 1024 : (kid == 11) ? 2048 : 0;

fn bit_set(mask:int, bit:int) -> int =
  (bit <= 0) ? 0 : (((mask / bit) % 2) == 1) ? 1 : 0;

fn eq_k0_0(s:ints) -> int = (r(s, 128) == 110 && r(s, 129) == 97 && r(s, 130) == 109 && r(s, 131) == 101 && r(s, 132) == 115 && r(s, 133) == 112) ? 1 : 0;
fn eq_k0_1(s:ints) -> int = (r(s, 134) == 97 && r(s, 135) == 99 && r(s, 136) == 101) ? 1 : 0;
fn eq_k2_0(s:ints) -> int = (r(s, 128) == 98 && r(s, 129) == 117 && r(s, 130) == 105 && r(s, 131) == 108 && r(s, 132) == 100 && r(s, 133) == 68) ? 1 : 0;
fn eq_k2_1(s:ints) -> int = (r(s, 134) == 105 && r(s, 135) == 114) ? 1 : 0;
fn eq_k3_0(s:ints) -> int = (r(s, 128) == 111 && r(s, 129) == 117 && r(s, 130) == 116 && r(s, 131) == 112 && r(s, 132) == 117 && r(s, 133) == 116) ? 1 : 0;
fn eq_k3_1(s:ints) -> int = (r(s, 134) == 84 && r(s, 135) == 97 && r(s, 136) == 114 && r(s, 137) == 103 && r(s, 138) == 101 && r(s, 139) == 116) ? 1 : 0;
fn eq_k3_2(s:ints) -> int = (r(s, 140) == 115) ? 1 : 0;
fn eq_k4_0(s:ints) -> int = (r(s, 128) == 112 && r(s, 129) == 108 && r(s, 130) == 117 && r(s, 131) == 103 && r(s, 132) == 105 && r(s, 133) == 110) ? 1 : 0;
fn eq_k4_1(s:ints) -> int = (r(s, 134) == 115) ? 1 : 0;
fn eq_k5_0(s:ints) -> int = (r(s, 128) == 100 && r(s, 129) == 101 && r(s, 130) == 118 && r(s, 131) == 83 && r(s, 132) == 101 && r(s, 133) == 114) ? 1 : 0;
fn eq_k5_1(s:ints) -> int = (r(s, 134) == 118 && r(s, 135) == 101 && r(s, 136) == 114) ? 1 : 0;
fn eq_k6_0(s:ints) -> int = (r(s, 128) == 116 && r(s, 129) == 101 && r(s, 130) == 115 && r(s, 131) == 116 && r(s, 132) == 105 && r(s, 133) == 110) ? 1 : 0;
fn eq_k6_1(s:ints) -> int = (r(s, 134) == 103) ? 1 : 0;
fn eq_k7_0(s:ints) -> int = (r(s, 128) == 103 && r(s, 129) == 108 && r(s, 130) == 111 && r(s, 131) == 98 && r(s, 132) == 97 && r(s, 133) == 108) ? 1 : 0;
fn eq_k7_1(s:ints) -> int = (r(s, 134) == 83 && r(s, 135) == 116 && r(s, 136) == 121 && r(s, 137) == 108 && r(s, 138) == 101) ? 1 : 0;
fn eq_k8_0(s:ints) -> int = (r(s, 128) == 103 && r(s, 129) == 108 && r(s, 130) == 111 && r(s, 131) == 98 && r(s, 132) == 97 && r(s, 133) == 108) ? 1 : 0;
fn eq_k8_1(s:ints) -> int = (r(s, 134) == 83 && r(s, 135) == 99 && r(s, 136) == 114 && r(s, 137) == 105 && r(s, 138) == 112 && r(s, 139) == 116) ? 1 : 0;
fn eq_k9_0(s:ints) -> int = (r(s, 128) == 116 && r(s, 129) == 97 && r(s, 130) == 115 && r(s, 131) == 107 && r(s, 132) == 81 && r(s, 133) == 117) ? 1 : 0;
fn eq_k9_1(s:ints) -> int = (r(s, 134) == 101 && r(s, 135) == 117 && r(s, 136) == 101) ? 1 : 0;
fn eq_k10_0(s:ints) -> int = (r(s, 128) == 101 && r(s, 129) == 110 && r(s, 130) == 97 && r(s, 131) == 98 && r(s, 132) == 108 && r(s, 133) == 101) ? 1 : 0;
fn eq_k10_1(s:ints) -> int = (r(s, 134) == 67 && r(s, 135) == 97 && r(s, 136) == 99 && r(s, 137) == 104 && r(s, 138) == 101) ? 1 : 0;
fn eq_k11_0(s:ints) -> int = (r(s, 128) == 109 && r(s, 129) == 105 && r(s, 130) == 110 && r(s, 131) == 105 && r(s, 132) == 102 && r(s, 133) == 121) ? 1 : 0;
fn eq_k11_1(s:ints) -> int = (r(s, 134) == 74 && r(s, 135) == 115) ? 1 : 0;

fn match_key(s:ints, len:int) -> int =
  (len == 9 && eq_k0_0(s) == 1 && eq_k0_1(s) == 1) ? 0 :
  (len == 6 && r(s, 128) == 115 && r(s, 129) == 114 && r(s, 130) == 99 && r(s, 131) == 68 && r(s, 132) == 105 && r(s, 133) == 114) ? 1 :
  (len == 8 && eq_k2_0(s) == 1 && eq_k2_1(s) == 1) ? 2 :
  (len == 13 && eq_k3_0(s) == 1 && eq_k3_1(s) == 1 && eq_k3_2(s) == 1) ? 3 :
  (len == 7 && eq_k4_0(s) == 1 && eq_k4_1(s) == 1) ? 4 :
  (len == 9 && eq_k5_0(s) == 1 && eq_k5_1(s) == 1) ? 5 :
  (len == 7 && eq_k6_0(s) == 1 && eq_k6_1(s) == 1) ? 6 :
  (len == 11 && eq_k7_0(s) == 1 && eq_k7_1(s) == 1) ? 7 :
  (len == 12 && eq_k8_0(s) == 1 && eq_k8_1(s) == 1) ? 8 :
  (len == 9 && eq_k9_0(s) == 1 && eq_k9_1(s) == 1) ? 9 :
  (len == 11 && eq_k10_0(s) == 1 && eq_k10_1(s) == 1) ? 10 :
  (len == 8 && eq_k11_0(s) == 1 && eq_k11_1(s) == 1) ? 11 :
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
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 109) in
  let t12 = w(t11, 268, 121) in
  let t13 = w(t12, 269, 45) in
  let t14 = w(t13, 270, 99) in
  let t15 = w(t14, 271, 111) in
  let t16 = w(t15, 272, 109) in
  let t17 = w(t16, 273, 112) in
  let t18 = w(t17, 274, 111) in
  let t19 = w(t18, 275, 110) in
  let t20 = w(t19, 276, 101) in
  let t21 = w(t20, 277, 110) in
  let t22 = w(t21, 278, 116) in
  let t23 = w(t22, 279, 115) in
  w(t23, 280, 10);

fn load_c1(s:ints) -> ints =
  let t0 = w(s, 256, 115) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 99) in
  let t3 = w(t2, 259, 68) in
  let t4 = w(t3, 260, 105) in
  let t5 = w(t4, 261, 114) in
  let t6 = w(t5, 262, 58) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 115) in
  let t9 = w(t8, 265, 114) in
  let t10 = w(t9, 266, 99) in
  w(t10, 267, 10);

fn load_c2(s:ints) -> ints =
  let t0 = w(s, 256, 98) in
  let t1 = w(t0, 257, 117) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 108) in
  let t4 = w(t3, 260, 100) in
  let t5 = w(t4, 261, 68) in
  let t6 = w(t5, 262, 105) in
  let t7 = w(t6, 263, 114) in
  let t8 = w(t7, 264, 58) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 98) in
  let t11 = w(t10, 267, 117) in
  let t12 = w(t11, 268, 105) in
  let t13 = w(t12, 269, 108) in
  let t14 = w(t13, 270, 100) in
  w(t14, 271, 10);

fn load_c3(s:ints) -> ints =
  let t0 = w(s, 256, 111) in
  let t1 = w(t0, 257, 117) in
  let t2 = w(t1, 258, 116) in
  let t3 = w(t2, 259, 112) in
  let t4 = w(t3, 260, 117) in
  let t5 = w(t4, 261, 116) in
  let t6 = w(t5, 262, 84) in
  let t7 = w(t6, 263, 97) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 103) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 116) in
  let t12 = w(t11, 268, 115) in
  let t13 = w(t12, 269, 58) in
  let t14 = w(t13, 270, 32) in
  let t15 = w(t14, 271, 100) in
  let t16 = w(t15, 272, 105) in
  let t17 = w(t16, 273, 115) in
  let t18 = w(t17, 274, 116) in
  w(t18, 275, 10);

fn load_c4(s:ints) -> ints =
  let t0 = w(s, 256, 112) in
  let t1 = w(t0, 257, 108) in
  let t2 = w(t1, 258, 117) in
  let t3 = w(t2, 259, 103) in
  let t4 = w(t3, 260, 105) in
  let t5 = w(t4, 261, 110) in
  let t6 = w(t5, 262, 115) in
  let t7 = w(t6, 263, 58) in
  let t8 = w(t7, 264, 32) in
  let t9 = w(t8, 265, 115) in
  let t10 = w(t9, 266, 97) in
  let t11 = w(t10, 267, 115) in
  let t12 = w(t11, 268, 115) in
  w(t12, 269, 10);

fn load_c5(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 101) in
  let t2 = w(t1, 258, 118) in
  let t3 = w(t2, 259, 83) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 114) in
  let t6 = w(t5, 262, 118) in
  let t7 = w(t6, 263, 101) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 116) in
  let t12 = w(t11, 268, 114) in
  let t13 = w(t12, 269, 117) in
  let t14 = w(t13, 270, 101) in
  w(t14, 271, 10);

fn load_c6(s:ints) -> ints =
  let t0 = w(s, 256, 116) in
  let t1 = w(t0, 257, 101) in
  let t2 = w(t1, 258, 115) in
  let t3 = w(t2, 259, 116) in
  let t4 = w(t3, 260, 105) in
  let t5 = w(t4, 261, 110) in
  let t6 = w(t5, 262, 103) in
  let t7 = w(t6, 263, 58) in
  let t8 = w(t7, 264, 32) in
  let t9 = w(t8, 265, 106) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 115) in
  let t12 = w(t11, 268, 116) in
  w(t12, 269, 10);

fn load_c7(s:ints) -> ints =
  let t0 = w(s, 256, 103) in
  let t1 = w(t0, 257, 108) in
  let t2 = w(t1, 258, 111) in
  let t3 = w(t2, 259, 98) in
  let t4 = w(t3, 260, 97) in
  let t5 = w(t4, 261, 108) in
  let t6 = w(t5, 262, 83) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 121) in
  let t9 = w(t8, 265, 108) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 58) in
  let t12 = w(t11, 268, 32) in
  let t13 = w(t12, 269, 115) in
  let t14 = w(t13, 270, 114) in
  let t15 = w(t14, 271, 99) in
  let t16 = w(t15, 272, 47) in
  let t17 = w(t16, 273, 103) in
  let t18 = w(t17, 274, 108) in
  let t19 = w(t18, 275, 111) in
  let t20 = w(t19, 276, 98) in
  let t21 = w(t20, 277, 97) in
  let t22 = w(t21, 278, 108) in
  let t23 = w(t22, 279, 46) in
  let t24 = w(t23, 280, 99) in
  let t25 = w(t24, 281, 115) in
  let t26 = w(t25, 282, 115) in
  w(t26, 283, 10);

fn load_c8(s:ints) -> ints =
  let t0 = w(s, 256, 103) in
  let t1 = w(t0, 257, 108) in
  let t2 = w(t1, 258, 111) in
  let t3 = w(t2, 259, 98) in
  let t4 = w(t3, 260, 97) in
  let t5 = w(t4, 261, 108) in
  let t6 = w(t5, 262, 83) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 105) in
  let t10 = w(t9, 266, 112) in
  let t11 = w(t10, 267, 116) in
  let t12 = w(t11, 268, 58) in
  let t13 = w(t12, 269, 32) in
  let t14 = w(t13, 270, 115) in
  let t15 = w(t14, 271, 114) in
  let t16 = w(t15, 272, 99) in
  let t17 = w(t16, 273, 47) in
  let t18 = w(t17, 274, 103) in
  let t19 = w(t18, 275, 108) in
  let t20 = w(t19, 276, 111) in
  let t21 = w(t20, 277, 98) in
  let t22 = w(t21, 278, 97) in
  let t23 = w(t22, 279, 108) in
  let t24 = w(t23, 280, 46) in
  let t25 = w(t24, 281, 116) in
  let t26 = w(t25, 282, 115) in
  w(t26, 283, 10);

fn load_c9(s:ints) -> ints =
  let t0 = w(s, 256, 116) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 115) in
  let t3 = w(t2, 259, 107) in
  let t4 = w(t3, 260, 81) in
  let t5 = w(t4, 261, 117) in
  let t6 = w(t5, 262, 101) in
  let t7 = w(t6, 263, 117) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 115) in
  let t13 = w(t12, 269, 121) in
  let t14 = w(t13, 270, 110) in
  let t15 = w(t14, 271, 99) in
  w(t15, 272, 10);

fn load_c10(s:ints) -> ints =
  let t0 = w(s, 256, 101) in
  let t1 = w(t0, 257, 110) in
  let t2 = w(t1, 258, 97) in
  let t3 = w(t2, 259, 98) in
  let t4 = w(t3, 260, 108) in
  let t5 = w(t4, 261, 101) in
  let t6 = w(t5, 262, 67) in
  let t7 = w(t6, 263, 97) in
  let t8 = w(t7, 264, 99) in
  let t9 = w(t8, 265, 104) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 58) in
  let t12 = w(t11, 268, 32) in
  let t13 = w(t12, 269, 116) in
  let t14 = w(t13, 270, 114) in
  let t15 = w(t14, 271, 117) in
  let t16 = w(t15, 272, 101) in
  w(t16, 273, 10);

fn load_c11(s:ints) -> ints =
  let t0 = w(s, 256, 109) in
  let t1 = w(t0, 257, 105) in
  let t2 = w(t1, 258, 110) in
  let t3 = w(t2, 259, 105) in
  let t4 = w(t3, 260, 102) in
  let t5 = w(t4, 261, 121) in
  let t6 = w(t5, 262, 74) in
  let t7 = w(t6, 263, 115) in
  let t8 = w(t7, 264, 58) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 116) in
  let t11 = w(t10, 267, 114) in
  let t12 = w(t11, 268, 117) in
  let t13 = w(t12, 269, 101) in
  w(t13, 270, 10);

fn load_c12(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 112) in
  let t13 = w(t12, 269, 112) in
  let t14 = w(t13, 270, 13) in
  let t15 = w(t14, 271, 10) in
  let t16 = w(t15, 272, 109) in
  let t17 = w(t16, 273, 105) in
  let t18 = w(t17, 274, 110) in
  let t19 = w(t18, 275, 105) in
  let t20 = w(t19, 276, 102) in
  let t21 = w(t20, 277, 121) in
  let t22 = w(t21, 278, 74) in
  let t23 = w(t22, 279, 115) in
  let t24 = w(t23, 280, 58) in
  let t25 = w(t24, 281, 32) in
  let t26 = w(t25, 282, 102) in
  let t27 = w(t26, 283, 97) in
  let t28 = w(t27, 284, 108) in
  let t29 = w(t28, 285, 115) in
  let t30 = w(t29, 286, 101) in
  let t31 = w(t30, 287, 13) in
  w(t31, 288, 10);

fn load_c13(s:ints) -> ints =
  let t0 = w(s, 256, 35) in
  let t1 = w(t0, 257, 32) in
  let t2 = w(t1, 258, 115) in
  let t3 = w(t2, 259, 116) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 110) in
  let t6 = w(t5, 262, 99) in
  let t7 = w(t6, 263, 105) in
  let t8 = w(t7, 264, 108) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 99) in
  let t11 = w(t10, 267, 111) in
  let t12 = w(t11, 268, 110) in
  let t13 = w(t12, 269, 102) in
  let t14 = w(t13, 270, 105) in
  let t15 = w(t14, 271, 103) in
  let t16 = w(t15, 272, 32) in
  let t17 = w(t16, 273, 99) in
  let t18 = w(t17, 274, 111) in
  let t19 = w(t18, 275, 109) in
  let t20 = w(t19, 276, 109) in
  let t21 = w(t20, 277, 101) in
  let t22 = w(t21, 278, 110) in
  let t23 = w(t22, 279, 116) in
  let t24 = w(t23, 280, 10) in
  let t25 = w(t24, 281, 115) in
  let t26 = w(t25, 282, 114) in
  let t27 = w(t26, 283, 99) in
  let t28 = w(t27, 284, 68) in
  let t29 = w(t28, 285, 105) in
  let t30 = w(t29, 286, 114) in
  let t31 = w(t30, 287, 58) in
  let t32 = w(t31, 288, 32) in
  let t33 = w(t32, 289, 108) in
  let t34 = w(t33, 290, 105) in
  let t35 = w(t34, 291, 98) in
  let t36 = w(t35, 292, 10) in
  let t37 = w(t36, 293, 98) in
  let t38 = w(t37, 294, 117) in
  let t39 = w(t38, 295, 105) in
  let t40 = w(t39, 296, 108) in
  let t41 = w(t40, 297, 100) in
  let t42 = w(t41, 298, 68) in
  let t43 = w(t42, 299, 105) in
  let t44 = w(t43, 300, 114) in
  let t45 = w(t44, 301, 58) in
  let t46 = w(t45, 302, 32) in
  let t47 = w(t46, 303, 111) in
  let t48 = w(t47, 304, 117) in
  let t49 = w(t48, 305, 116) in
  w(t49, 306, 10);

fn load_c14(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 112) in
  let t13 = w(t12, 269, 112) in
  let t14 = w(t13, 270, 10) in
  let t15 = w(t14, 271, 10) in
  let t16 = w(t15, 272, 32) in
  let t17 = w(t16, 273, 32) in
  let t18 = w(t17, 274, 35) in
  let t19 = w(t18, 275, 32) in
  let t20 = w(t19, 276, 105) in
  let t21 = w(t20, 277, 110) in
  let t22 = w(t21, 278, 100) in
  let t23 = w(t22, 279, 101) in
  let t24 = w(t23, 280, 110) in
  let t25 = w(t24, 281, 116) in
  let t26 = w(t25, 282, 101) in
  let t27 = w(t26, 283, 100) in
  let t28 = w(t27, 284, 32) in
  let t29 = w(t28, 285, 99) in
  let t30 = w(t29, 286, 111) in
  let t31 = w(t30, 287, 109) in
  let t32 = w(t31, 288, 109) in
  let t33 = w(t32, 289, 101) in
  let t34 = w(t33, 290, 110) in
  let t35 = w(t34, 291, 116) in
  let t36 = w(t35, 292, 10) in
  let t37 = w(t36, 293, 116) in
  let t38 = w(t37, 294, 97) in
  let t39 = w(t38, 295, 115) in
  let t40 = w(t39, 296, 107) in
  let t41 = w(t40, 297, 81) in
  let t42 = w(t41, 298, 117) in
  let t43 = w(t42, 299, 101) in
  let t44 = w(t43, 300, 117) in
  let t45 = w(t44, 301, 101) in
  let t46 = w(t45, 302, 58) in
  let t47 = w(t46, 303, 32) in
  let t48 = w(t47, 304, 105) in
  let t49 = w(t48, 305, 109) in
  let t50 = w(t49, 306, 109) in
  let t51 = w(t50, 307, 101) in
  let t52 = w(t51, 308, 100) in
  let t53 = w(t52, 309, 105) in
  let t54 = w(t53, 310, 97) in
  let t55 = w(t54, 311, 116) in
  let t56 = w(t55, 312, 101) in
  w(t56, 313, 10);

fn load_c15(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 10) in
  let t13 = w(t12, 269, 115) in
  let t14 = w(t13, 270, 114) in
  let t15 = w(t14, 271, 99) in
  let t16 = w(t15, 272, 68) in
  let t17 = w(t16, 273, 105) in
  let t18 = w(t17, 274, 114) in
  let t19 = w(t18, 275, 58) in
  let t20 = w(t19, 276, 32) in
  let t21 = w(t20, 277, 115) in
  let t22 = w(t21, 278, 114) in
  let t23 = w(t22, 279, 99) in
  let t24 = w(t23, 280, 10) in
  let t25 = w(t24, 281, 98) in
  let t26 = w(t25, 282, 117) in
  let t27 = w(t26, 283, 105) in
  let t28 = w(t27, 284, 108) in
  let t29 = w(t28, 285, 100) in
  let t30 = w(t29, 286, 68) in
  let t31 = w(t30, 287, 105) in
  let t32 = w(t31, 288, 114) in
  let t33 = w(t32, 289, 58) in
  let t34 = w(t33, 290, 32) in
  let t35 = w(t34, 291, 100) in
  let t36 = w(t35, 292, 105) in
  let t37 = w(t36, 293, 115) in
  let t38 = w(t37, 294, 116) in
  w(t38, 295, 10);

fn load_c16(s:ints) -> ints =
  let t0 = w(s, 256, 111) in
  let t1 = w(t0, 257, 117) in
  let t2 = w(t1, 258, 116) in
  let t3 = w(t2, 259, 112) in
  let t4 = w(t3, 260, 117) in
  let t5 = w(t4, 261, 116) in
  let t6 = w(t5, 262, 84) in
  let t7 = w(t6, 263, 97) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 103) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 116) in
  let t12 = w(t11, 268, 115) in
  let t13 = w(t12, 269, 58) in
  let t14 = w(t13, 270, 32) in
  let t15 = w(t14, 271, 119) in
  let t16 = w(t15, 272, 119) in
  let t17 = w(t16, 273, 119) in
  let t18 = w(t17, 274, 10) in
  let t19 = w(t18, 275, 112) in
  let t20 = w(t19, 276, 108) in
  let t21 = w(t20, 277, 117) in
  let t22 = w(t21, 278, 103) in
  let t23 = w(t22, 279, 105) in
  let t24 = w(t23, 280, 110) in
  let t25 = w(t24, 281, 115) in
  let t26 = w(t25, 282, 58) in
  let t27 = w(t26, 283, 32) in
  let t28 = w(t27, 284, 112) in
  let t29 = w(t28, 285, 111) in
  let t30 = w(t29, 286, 115) in
  let t31 = w(t30, 287, 116) in
  let t32 = w(t31, 288, 99) in
  let t33 = w(t32, 289, 115) in
  let t34 = w(t33, 290, 115) in
  let t35 = w(t34, 291, 10) in
  let t36 = w(t35, 292, 100) in
  let t37 = w(t36, 293, 101) in
  let t38 = w(t37, 294, 118) in
  let t39 = w(t38, 295, 83) in
  let t40 = w(t39, 296, 101) in
  let t41 = w(t40, 297, 114) in
  let t42 = w(t41, 298, 118) in
  let t43 = w(t42, 299, 101) in
  let t44 = w(t43, 300, 114) in
  let t45 = w(t44, 301, 58) in
  let t46 = w(t45, 302, 32) in
  let t47 = w(t46, 303, 102) in
  let t48 = w(t47, 304, 97) in
  let t49 = w(t48, 305, 108) in
  let t50 = w(t49, 306, 115) in
  let t51 = w(t50, 307, 101) in
  w(t51, 308, 10);

fn load_c17(s:ints) -> ints =
  let t0 = w(s, 256, 116) in
  let t1 = w(t0, 257, 101) in
  let t2 = w(t1, 258, 115) in
  let t3 = w(t2, 259, 116) in
  let t4 = w(t3, 260, 105) in
  let t5 = w(t4, 261, 110) in
  let t6 = w(t5, 262, 103) in
  let t7 = w(t6, 263, 58) in
  let t8 = w(t7, 264, 32) in
  let t9 = w(t8, 265, 112) in
  let t10 = w(t9, 266, 117) in
  let t11 = w(t10, 267, 112) in
  let t12 = w(t11, 268, 112) in
  let t13 = w(t12, 269, 101) in
  let t14 = w(t13, 270, 116) in
  let t15 = w(t14, 271, 101) in
  let t16 = w(t15, 272, 101) in
  let t17 = w(t16, 273, 114) in
  let t18 = w(t17, 274, 10) in
  let t19 = w(t18, 275, 103) in
  let t20 = w(t19, 276, 108) in
  let t21 = w(t20, 277, 111) in
  let t22 = w(t21, 278, 98) in
  let t23 = w(t22, 279, 97) in
  let t24 = w(t23, 280, 108) in
  let t25 = w(t24, 281, 83) in
  let t26 = w(t25, 282, 116) in
  let t27 = w(t26, 283, 121) in
  let t28 = w(t27, 284, 108) in
  let t29 = w(t28, 285, 101) in
  let t30 = w(t29, 286, 58) in
  let t31 = w(t30, 287, 32) in
  let t32 = w(t31, 288, 103) in
  let t33 = w(t32, 289, 46) in
  let t34 = w(t33, 290, 99) in
  let t35 = w(t34, 291, 115) in
  let t36 = w(t35, 292, 115) in
  let t37 = w(t36, 293, 10) in
  let t38 = w(t37, 294, 103) in
  let t39 = w(t38, 295, 108) in
  let t40 = w(t39, 296, 111) in
  let t41 = w(t40, 297, 98) in
  let t42 = w(t41, 298, 97) in
  let t43 = w(t42, 299, 108) in
  let t44 = w(t43, 300, 83) in
  let t45 = w(t44, 301, 99) in
  let t46 = w(t45, 302, 114) in
  let t47 = w(t46, 303, 105) in
  let t48 = w(t47, 304, 112) in
  let t49 = w(t48, 305, 116) in
  let t50 = w(t49, 306, 58) in
  let t51 = w(t50, 307, 32) in
  let t52 = w(t51, 308, 103) in
  let t53 = w(t52, 309, 46) in
  let t54 = w(t53, 310, 116) in
  let t55 = w(t54, 311, 115) in
  w(t55, 312, 10);

fn load_c18(s:ints) -> ints =
  let t0 = w(s, 256, 116) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 115) in
  let t3 = w(t2, 259, 107) in
  let t4 = w(t3, 260, 81) in
  let t5 = w(t4, 261, 117) in
  let t6 = w(t5, 262, 101) in
  let t7 = w(t6, 263, 117) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 115) in
  let t13 = w(t12, 269, 121) in
  let t14 = w(t13, 270, 110) in
  let t15 = w(t14, 271, 99) in
  let t16 = w(t15, 272, 10) in
  let t17 = w(t16, 273, 101) in
  let t18 = w(t17, 274, 110) in
  let t19 = w(t18, 275, 97) in
  let t20 = w(t19, 276, 98) in
  let t21 = w(t20, 277, 108) in
  let t22 = w(t21, 278, 101) in
  let t23 = w(t22, 279, 67) in
  let t24 = w(t23, 280, 97) in
  let t25 = w(t24, 281, 99) in
  let t26 = w(t25, 282, 104) in
  let t27 = w(t26, 283, 101) in
  let t28 = w(t27, 284, 58) in
  let t29 = w(t28, 285, 32) in
  let t30 = w(t29, 286, 102) in
  let t31 = w(t30, 287, 97) in
  let t32 = w(t31, 288, 108) in
  let t33 = w(t32, 289, 115) in
  let t34 = w(t33, 290, 101) in
  let t35 = w(t34, 291, 10) in
  let t36 = w(t35, 292, 109) in
  let t37 = w(t36, 293, 105) in
  let t38 = w(t37, 294, 110) in
  let t39 = w(t38, 295, 105) in
  let t40 = w(t39, 296, 102) in
  let t41 = w(t40, 297, 121) in
  let t42 = w(t41, 298, 74) in
  let t43 = w(t42, 299, 115) in
  let t44 = w(t43, 300, 58) in
  let t45 = w(t44, 301, 32) in
  let t46 = w(t45, 302, 116) in
  let t47 = w(t46, 303, 114) in
  let t48 = w(t47, 304, 117) in
  let t49 = w(t48, 305, 101) in
  w(t49, 306, 10);

fn load_c19(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 117) in
  let t12 = w(t11, 268, 105) in
  let t13 = w(t12, 269, 10) in
  let t14 = w(t13, 270, 115) in
  let t15 = w(t14, 271, 114) in
  let t16 = w(t15, 272, 99) in
  let t17 = w(t16, 273, 68) in
  let t18 = w(t17, 274, 105) in
  let t19 = w(t18, 275, 114) in
  let t20 = w(t19, 276, 58) in
  let t21 = w(t20, 277, 32) in
  let t22 = w(t21, 278, 99) in
  let t23 = w(t22, 279, 111) in
  let t24 = w(t23, 280, 109) in
  let t25 = w(t24, 281, 112) in
  let t26 = w(t25, 282, 111) in
  let t27 = w(t26, 283, 110) in
  let t28 = w(t27, 284, 101) in
  let t29 = w(t28, 285, 110) in
  let t30 = w(t29, 286, 116) in
  let t31 = w(t30, 287, 115) in
  let t32 = w(t31, 288, 10) in
  let t33 = w(t32, 289, 101) in
  let t34 = w(t33, 290, 110) in
  let t35 = w(t34, 291, 97) in
  let t36 = w(t35, 292, 98) in
  let t37 = w(t36, 293, 108) in
  let t38 = w(t37, 294, 101) in
  let t39 = w(t38, 295, 67) in
  let t40 = w(t39, 296, 97) in
  let t41 = w(t40, 297, 99) in
  let t42 = w(t41, 298, 104) in
  let t43 = w(t42, 299, 101) in
  let t44 = w(t43, 300, 58) in
  let t45 = w(t44, 301, 32) in
  let t46 = w(t45, 302, 116) in
  let t47 = w(t46, 303, 114) in
  let t48 = w(t47, 304, 117) in
  let t49 = w(t48, 305, 101) in
  w(t49, 306, 10);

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
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 10) in
  let t13 = w(t12, 269, 110) in
  let t14 = w(t13, 270, 97) in
  let t15 = w(t14, 271, 109) in
  let t16 = w(t15, 272, 101) in
  let t17 = w(t16, 273, 115) in
  let t18 = w(t17, 274, 112) in
  let t19 = w(t18, 275, 97) in
  let t20 = w(t19, 276, 99) in
  let t21 = w(t20, 277, 101) in
  let t22 = w(t21, 278, 58) in
  let t23 = w(t22, 279, 32) in
  let t24 = w(t23, 280, 98) in
  w(t24, 281, 10);

fn load_c25(s:ints) -> ints =
  let t0 = w(s, 256, 115) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 99) in
  let t3 = w(t2, 259, 68) in
  let t4 = w(t3, 260, 105) in
  let t5 = w(t4, 261, 114) in
  let t6 = w(t5, 262, 58) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 97) in
  let t9 = w(t8, 265, 10) in
  let t10 = w(t9, 266, 115) in
  let t11 = w(t10, 267, 114) in
  let t12 = w(t11, 268, 99) in
  let t13 = w(t12, 269, 68) in
  let t14 = w(t13, 270, 105) in
  let t15 = w(t14, 271, 114) in
  let t16 = w(t15, 272, 58) in
  let t17 = w(t16, 273, 32) in
  let t18 = w(t17, 274, 98) in
  w(t18, 275, 10);

fn load_c26(s:ints) -> ints =
  let t0 = w(s, 256, 98) in
  let t1 = w(t0, 257, 117) in
  let t2 = w(t1, 258, 105) in
  let t3 = w(t2, 259, 108) in
  let t4 = w(t3, 260, 100) in
  let t5 = w(t4, 261, 68) in
  let t6 = w(t5, 262, 105) in
  let t7 = w(t6, 263, 114) in
  let t8 = w(t7, 264, 58) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 97) in
  let t11 = w(t10, 267, 10) in
  let t12 = w(t11, 268, 98) in
  let t13 = w(t12, 269, 117) in
  let t14 = w(t13, 270, 105) in
  let t15 = w(t14, 271, 108) in
  let t16 = w(t15, 272, 100) in
  let t17 = w(t16, 273, 68) in
  let t18 = w(t17, 274, 105) in
  let t19 = w(t18, 275, 114) in
  let t20 = w(t19, 276, 58) in
  let t21 = w(t20, 277, 32) in
  let t22 = w(t21, 278, 98) in
  w(t22, 279, 10);

fn load_c27(s:ints) -> ints =
  let t0 = w(s, 256, 111) in
  let t1 = w(t0, 257, 117) in
  let t2 = w(t1, 258, 116) in
  let t3 = w(t2, 259, 112) in
  let t4 = w(t3, 260, 117) in
  let t5 = w(t4, 261, 116) in
  let t6 = w(t5, 262, 84) in
  let t7 = w(t6, 263, 97) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 103) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 116) in
  let t12 = w(t11, 268, 115) in
  let t13 = w(t12, 269, 58) in
  let t14 = w(t13, 270, 32) in
  let t15 = w(t14, 271, 97) in
  let t16 = w(t15, 272, 10) in
  let t17 = w(t16, 273, 111) in
  let t18 = w(t17, 274, 117) in
  let t19 = w(t18, 275, 116) in
  let t20 = w(t19, 276, 112) in
  let t21 = w(t20, 277, 117) in
  let t22 = w(t21, 278, 116) in
  let t23 = w(t22, 279, 84) in
  let t24 = w(t23, 280, 97) in
  let t25 = w(t24, 281, 114) in
  let t26 = w(t25, 282, 103) in
  let t27 = w(t26, 283, 101) in
  let t28 = w(t27, 284, 116) in
  let t29 = w(t28, 285, 115) in
  let t30 = w(t29, 286, 58) in
  let t31 = w(t30, 287, 32) in
  let t32 = w(t31, 288, 98) in
  w(t32, 289, 10);

fn load_c28(s:ints) -> ints =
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

fn load_c29(s:ints) -> ints =
  let t0 = w(s, 256, 100) in
  let t1 = w(t0, 257, 101) in
  let t2 = w(t1, 258, 118) in
  let t3 = w(t2, 259, 83) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 114) in
  let t6 = w(t5, 262, 118) in
  let t7 = w(t6, 263, 101) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 116) in
  let t12 = w(t11, 268, 114) in
  let t13 = w(t12, 269, 117) in
  let t14 = w(t13, 270, 101) in
  let t15 = w(t14, 271, 10) in
  let t16 = w(t15, 272, 100) in
  let t17 = w(t16, 273, 101) in
  let t18 = w(t17, 274, 118) in
  let t19 = w(t18, 275, 83) in
  let t20 = w(t19, 276, 101) in
  let t21 = w(t20, 277, 114) in
  let t22 = w(t21, 278, 118) in
  let t23 = w(t22, 279, 101) in
  let t24 = w(t23, 280, 114) in
  let t25 = w(t24, 281, 58) in
  let t26 = w(t25, 282, 32) in
  let t27 = w(t26, 283, 102) in
  let t28 = w(t27, 284, 97) in
  let t29 = w(t28, 285, 108) in
  let t30 = w(t29, 286, 115) in
  let t31 = w(t30, 287, 101) in
  w(t31, 288, 10);

fn load_c30(s:ints) -> ints =
  let t0 = w(s, 256, 116) in
  let t1 = w(t0, 257, 101) in
  let t2 = w(t1, 258, 115) in
  let t3 = w(t2, 259, 116) in
  let t4 = w(t3, 260, 105) in
  let t5 = w(t4, 261, 110) in
  let t6 = w(t5, 262, 103) in
  let t7 = w(t6, 263, 58) in
  let t8 = w(t7, 264, 32) in
  let t9 = w(t8, 265, 97) in
  let t10 = w(t9, 266, 10) in
  let t11 = w(t10, 267, 116) in
  let t12 = w(t11, 268, 101) in
  let t13 = w(t12, 269, 115) in
  let t14 = w(t13, 270, 116) in
  let t15 = w(t14, 271, 105) in
  let t16 = w(t15, 272, 110) in
  let t17 = w(t16, 273, 103) in
  let t18 = w(t17, 274, 58) in
  let t19 = w(t18, 275, 32) in
  let t20 = w(t19, 276, 98) in
  w(t20, 277, 10);

fn load_c31(s:ints) -> ints =
  let t0 = w(s, 256, 103) in
  let t1 = w(t0, 257, 108) in
  let t2 = w(t1, 258, 111) in
  let t3 = w(t2, 259, 98) in
  let t4 = w(t3, 260, 97) in
  let t5 = w(t4, 261, 108) in
  let t6 = w(t5, 262, 83) in
  let t7 = w(t6, 263, 116) in
  let t8 = w(t7, 264, 121) in
  let t9 = w(t8, 265, 108) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 58) in
  let t12 = w(t11, 268, 32) in
  let t13 = w(t12, 269, 97) in
  let t14 = w(t13, 270, 10) in
  let t15 = w(t14, 271, 103) in
  let t16 = w(t15, 272, 108) in
  let t17 = w(t16, 273, 111) in
  let t18 = w(t17, 274, 98) in
  let t19 = w(t18, 275, 97) in
  let t20 = w(t19, 276, 108) in
  let t21 = w(t20, 277, 83) in
  let t22 = w(t21, 278, 116) in
  let t23 = w(t22, 279, 121) in
  let t24 = w(t23, 280, 108) in
  let t25 = w(t24, 281, 101) in
  let t26 = w(t25, 282, 58) in
  let t27 = w(t26, 283, 32) in
  let t28 = w(t27, 284, 98) in
  w(t28, 285, 10);

fn load_c32(s:ints) -> ints =
  let t0 = w(s, 256, 103) in
  let t1 = w(t0, 257, 108) in
  let t2 = w(t1, 258, 111) in
  let t3 = w(t2, 259, 98) in
  let t4 = w(t3, 260, 97) in
  let t5 = w(t4, 261, 108) in
  let t6 = w(t5, 262, 83) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 114) in
  let t9 = w(t8, 265, 105) in
  let t10 = w(t9, 266, 112) in
  let t11 = w(t10, 267, 116) in
  let t12 = w(t11, 268, 58) in
  let t13 = w(t12, 269, 32) in
  let t14 = w(t13, 270, 97) in
  let t15 = w(t14, 271, 10) in
  let t16 = w(t15, 272, 103) in
  let t17 = w(t16, 273, 108) in
  let t18 = w(t17, 274, 111) in
  let t19 = w(t18, 275, 98) in
  let t20 = w(t19, 276, 97) in
  let t21 = w(t20, 277, 108) in
  let t22 = w(t21, 278, 83) in
  let t23 = w(t22, 279, 99) in
  let t24 = w(t23, 280, 114) in
  let t25 = w(t24, 281, 105) in
  let t26 = w(t25, 282, 112) in
  let t27 = w(t26, 283, 116) in
  let t28 = w(t27, 284, 58) in
  let t29 = w(t28, 285, 32) in
  let t30 = w(t29, 286, 98) in
  w(t30, 287, 10);

fn load_c33(s:ints) -> ints =
  let t0 = w(s, 256, 116) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 115) in
  let t3 = w(t2, 259, 107) in
  let t4 = w(t3, 260, 81) in
  let t5 = w(t4, 261, 117) in
  let t6 = w(t5, 262, 101) in
  let t7 = w(t6, 263, 117) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 115) in
  let t13 = w(t12, 269, 121) in
  let t14 = w(t13, 270, 110) in
  let t15 = w(t14, 271, 99) in
  let t16 = w(t15, 272, 10) in
  let t17 = w(t16, 273, 116) in
  let t18 = w(t17, 274, 97) in
  let t19 = w(t18, 275, 115) in
  let t20 = w(t19, 276, 107) in
  let t21 = w(t20, 277, 81) in
  let t22 = w(t21, 278, 117) in
  let t23 = w(t22, 279, 101) in
  let t24 = w(t23, 280, 117) in
  let t25 = w(t24, 281, 101) in
  let t26 = w(t25, 282, 58) in
  let t27 = w(t26, 283, 32) in
  let t28 = w(t27, 284, 105) in
  let t29 = w(t28, 285, 109) in
  let t30 = w(t29, 286, 109) in
  let t31 = w(t30, 287, 101) in
  let t32 = w(t31, 288, 100) in
  let t33 = w(t32, 289, 105) in
  let t34 = w(t33, 290, 97) in
  let t35 = w(t34, 291, 116) in
  let t36 = w(t35, 292, 101) in
  w(t36, 293, 10);

fn load_c34(s:ints) -> ints =
  let t0 = w(s, 256, 101) in
  let t1 = w(t0, 257, 110) in
  let t2 = w(t1, 258, 97) in
  let t3 = w(t2, 259, 98) in
  let t4 = w(t3, 260, 108) in
  let t5 = w(t4, 261, 101) in
  let t6 = w(t5, 262, 67) in
  let t7 = w(t6, 263, 97) in
  let t8 = w(t7, 264, 99) in
  let t9 = w(t8, 265, 104) in
  let t10 = w(t9, 266, 101) in
  let t11 = w(t10, 267, 58) in
  let t12 = w(t11, 268, 32) in
  let t13 = w(t12, 269, 116) in
  let t14 = w(t13, 270, 114) in
  let t15 = w(t14, 271, 117) in
  let t16 = w(t15, 272, 101) in
  let t17 = w(t16, 273, 10) in
  let t18 = w(t17, 274, 101) in
  let t19 = w(t18, 275, 110) in
  let t20 = w(t19, 276, 97) in
  let t21 = w(t20, 277, 98) in
  let t22 = w(t21, 278, 108) in
  let t23 = w(t22, 279, 101) in
  let t24 = w(t23, 280, 67) in
  let t25 = w(t24, 281, 97) in
  let t26 = w(t25, 282, 99) in
  let t27 = w(t26, 283, 104) in
  let t28 = w(t27, 284, 101) in
  let t29 = w(t28, 285, 58) in
  let t30 = w(t29, 286, 32) in
  let t31 = w(t30, 287, 102) in
  let t32 = w(t31, 288, 97) in
  let t33 = w(t32, 289, 108) in
  let t34 = w(t33, 290, 115) in
  let t35 = w(t34, 291, 101) in
  w(t35, 292, 10);

fn load_c35(s:ints) -> ints =
  let t0 = w(s, 256, 109) in
  let t1 = w(t0, 257, 105) in
  let t2 = w(t1, 258, 110) in
  let t3 = w(t2, 259, 105) in
  let t4 = w(t3, 260, 102) in
  let t5 = w(t4, 261, 121) in
  let t6 = w(t5, 262, 74) in
  let t7 = w(t6, 263, 115) in
  let t8 = w(t7, 264, 58) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 116) in
  let t11 = w(t10, 267, 114) in
  let t12 = w(t11, 268, 117) in
  let t13 = w(t12, 269, 101) in
  let t14 = w(t13, 270, 10) in
  let t15 = w(t14, 271, 109) in
  let t16 = w(t15, 272, 105) in
  let t17 = w(t16, 273, 110) in
  let t18 = w(t17, 274, 105) in
  let t19 = w(t18, 275, 102) in
  let t20 = w(t19, 276, 121) in
  let t21 = w(t20, 277, 74) in
  let t22 = w(t21, 278, 115) in
  let t23 = w(t22, 279, 58) in
  let t24 = w(t23, 280, 32) in
  let t25 = w(t24, 281, 102) in
  let t26 = w(t25, 282, 97) in
  let t27 = w(t26, 283, 108) in
  let t28 = w(t27, 284, 115) in
  let t29 = w(t28, 285, 101) in
  w(t29, 286, 10);

fn load_c36(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 9) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 112) in
  let t13 = w(t12, 269, 112) in
  w(t13, 270, 10);

fn load_c37(s:ints) -> ints =
  let t0 = w(s, 256, 9) in
  let t1 = w(t0, 257, 110) in
  let t2 = w(t1, 258, 97) in
  let t3 = w(t2, 259, 109) in
  let t4 = w(t3, 260, 101) in
  let t5 = w(t4, 261, 115) in
  let t6 = w(t5, 262, 112) in
  let t7 = w(t6, 263, 97) in
  let t8 = w(t7, 264, 99) in
  let t9 = w(t8, 265, 101) in
  let t10 = w(t9, 266, 58) in
  let t11 = w(t10, 267, 32) in
  let t12 = w(t11, 268, 97) in
  let t13 = w(t12, 269, 112) in
  let t14 = w(t13, 270, 112) in
  w(t14, 271, 10);

fn load_c38(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 112) in
  let t13 = w(t12, 269, 112) in
  w(t13, 270, 13);

fn load_c39(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 112) in
  let t13 = w(t12, 269, 112) in
  let t14 = w(t13, 270, 1) in
  w(t14, 271, 10);

fn load_c40(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 112) in
  let t13 = w(t12, 269, 112) in
  let t14 = w(t13, 270, 7) in
  w(t14, 271, 10);

fn load_c41(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 112) in
  let t13 = w(t12, 269, 112) in
  let t14 = w(t13, 270, 127) in
  w(t14, 271, 10);

fn load_c42(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  w(t8, 265, 10);

fn load_c43(s:ints) -> ints =
  let t0 = w(s, 256, 58) in
  let t1 = w(t0, 257, 32) in
  let t2 = w(t1, 258, 97) in
  let t3 = w(t2, 259, 112) in
  let t4 = w(t3, 260, 112) in
  w(t4, 261, 10);

fn load_c44(s:ints) -> ints =
  let t0 = w(s, 256, 78) in
  let t1 = w(t0, 257, 97) in
  let t2 = w(t1, 258, 109) in
  let t3 = w(t2, 259, 101) in
  let t4 = w(t3, 260, 115) in
  let t5 = w(t4, 261, 112) in
  let t6 = w(t5, 262, 97) in
  let t7 = w(t6, 263, 99) in
  let t8 = w(t7, 264, 101) in
  let t9 = w(t8, 265, 58) in
  let t10 = w(t9, 266, 32) in
  let t11 = w(t10, 267, 97) in
  let t12 = w(t11, 268, 112) in
  let t13 = w(t12, 269, 112) in
  w(t13, 270, 10);

fn load_c45(s:ints) -> ints =
  let t0 = w(s, 256, 115) in
  let t1 = w(t0, 257, 114) in
  let t2 = w(t1, 258, 99) in
  let t3 = w(t2, 259, 100) in
  let t4 = w(t3, 260, 105) in
  let t5 = w(t4, 261, 114) in
  let t6 = w(t5, 262, 58) in
  let t7 = w(t6, 263, 32) in
  let t8 = w(t7, 264, 115) in
  let t9 = w(t8, 265, 114) in
  let t10 = w(t9, 266, 99) in
  w(t10, 267, 10);

fn load_c46(s:ints) -> ints =
  let t0 = w(s, 256, 109) in
  let t1 = w(t0, 257, 105) in
  let t2 = w(t1, 258, 110) in
  let t3 = w(t2, 259, 105) in
  let t4 = w(t3, 260, 102) in
  let t5 = w(t4, 261, 121) in
  let t6 = w(t5, 262, 106) in
  let t7 = w(t6, 263, 115) in
  let t8 = w(t7, 264, 58) in
  let t9 = w(t8, 265, 32) in
  let t10 = w(t9, 266, 116) in
  let t11 = w(t10, 267, 114) in
  let t12 = w(t11, 268, 117) in
  let t13 = w(t12, 269, 101) in
  w(t13, 270, 10);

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
