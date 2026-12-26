// marionette-yaml-cfg-hdr-pure-gs — Marionette.js UI framework YAML config header validator (MAGIC=0x4D524E54 "MRNT")
// RedwoodJS Full-Stack React Framework YAML Config Validator — Pure GS zero-libc ELF64
// Strict top-level YAML allowlist validator: # comments, LF/CRLF, tab & control-byte rejection,
// 12-bit duplicate top-level key mask via staged pending slot (572 -> 560).
// Allowlisted keys: web, api, browser, graphql, experimental, studio, generate, schemaPath, includePaths, port, host, title

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn key_bit(kid:int) -> int =
  (kid == 0) ? 1 : (kid == 1) ? 2 : (kid == 2) ? 4 : (kid == 3) ? 8 :
  (kid == 4) ? 16 : (kid == 5) ? 32 : (kid == 6) ? 64 : (kid == 7) ? 128 :
  (kid == 8) ? 256 : (kid == 9) ? 512 : (kid == 10) ? 1024 : (kid == 11) ? 2048 : 0;

fn bit_set(mask:int, bit:int) -> int =
  (bit <= 0) ? 0 : (((mask / bit) % 2) == 1) ? 1 : 0;

fn eq_k0_0(s:ints) -> int = (r(s, 128) == 101 && r(s, 129) == 110 && r(s, 130) == 116 && r(s, 131) == 114 && r(s, 132) == 121) ? 1 : 0;
fn eq_k1_0(s:ints) -> int = (r(s, 128) == 109 && r(s, 129) == 111 && r(s, 130) == 100 && r(s, 131) == 101) ? 1 : 0;
fn eq_k2_0(s:ints) -> int = (r(s, 128) == 116 && r(s, 129) == 97 && r(s, 130) == 114 && r(s, 131) == 103 && r(s, 132) == 101 && r(s, 133) == 116) ? 1 : 0;
fn eq_k3_0(s:ints) -> int = (r(s, 128) == 109 && r(s, 129) == 105 && r(s, 130) == 110 && r(s, 131) == 105 && r(s, 132) == 102 && r(s, 133) == 121) ? 1 : 0;
fn eq_k4_0(s:ints) -> int = (r(s, 128) == 115 && r(s, 129) == 111 && r(s, 130) == 117 && r(s, 131) == 114 && r(s, 132) == 99 && r(s, 133) == 101) ? 1 : 0;
fn eq_k4_6(s:ints) -> int = (r(s, 134) == 109 && r(s, 135) == 97 && r(s, 136) == 112) ? 1 : 0;
fn eq_k5_0(s:ints) -> int = (r(s, 128) == 112 && r(s, 129) == 108 && r(s, 130) == 117 && r(s, 131) == 103 && r(s, 132) == 105 && r(s, 133) == 110) ? 1 : 0;
fn eq_k5_6(s:ints) -> int = (r(s, 134) == 115) ? 1 : 0;
fn eq_k6_0(s:ints) -> int = (r(s, 128) == 100 && r(s, 129) == 101 && r(s, 130) == 102 && r(s, 131) == 105 && r(s, 132) == 110 && r(s, 133) == 101) ? 1 : 0;
fn eq_k7_0(s:ints) -> int = (r(s, 128) == 101 && r(s, 129) == 120 && r(s, 130) == 116 && r(s, 131) == 101 && r(s, 132) == 114 && r(s, 133) == 110) ? 1 : 0;
fn eq_k7_6(s:ints) -> int = (r(s, 134) == 97 && r(s, 135) == 108) ? 1 : 0;
fn eq_k8_0(s:ints) -> int = (r(s, 128) == 102 && r(s, 129) == 111 && r(s, 130) == 114 && r(s, 131) == 109 && r(s, 132) == 97 && r(s, 133) == 116) ? 1 : 0;
fn eq_k9_0(s:ints) -> int = (r(s, 128) == 111 && r(s, 129) == 117 && r(s, 130) == 116 && r(s, 131) == 100 && r(s, 132) == 105 && r(s, 133) == 114) ? 1 : 0;
fn eq_k10_0(s:ints) -> int = (r(s, 128) == 116 && r(s, 129) == 115 && r(s, 130) == 99 && r(s, 131) == 111 && r(s, 132) == 110 && r(s, 133) == 102) ? 1 : 0;
fn eq_k10_6(s:ints) -> int = (r(s, 134) == 105 && r(s, 135) == 103) ? 1 : 0;
fn eq_k11_0(s:ints) -> int = (r(s, 128) == 109 && r(s, 129) == 97 && r(s, 130) == 114 && r(s, 131) == 105 && r(s, 132) == 111 && r(s, 133) == 110) ? 1 : 0;
fn eq_k11_6(s:ints) -> int = (r(s, 134) == 101 && r(s, 135) == 116 && r(s, 136) == 116 && r(s, 137) == 101) ? 1 : 0;

fn match_key(s:ints, klen:int) -> int =
  (klen == 5 && eq_k0_0(s) == 1) ? 0 :
  (klen == 4 && eq_k1_0(s) == 1) ? 1 :
  (klen == 6 && eq_k2_0(s) == 1) ? 2 :
  (klen == 6 && eq_k3_0(s) == 1) ? 3 :
  (klen == 9 && eq_k4_0(s) == 1 && eq_k4_6(s) == 1) ? 4 :
  (klen == 7 && eq_k5_0(s) == 1 && eq_k5_6(s) == 1) ? 5 :
  (klen == 6 && eq_k6_0(s) == 1) ? 6 :
  (klen == 8 && eq_k7_0(s) == 1 && eq_k7_6(s) == 1) ? 7 :
  (klen == 6 && eq_k8_0(s) == 1) ? 8 :
  (klen == 6 && eq_k9_0(s) == 1) ? 9 :
  (klen == 8 && eq_k10_0(s) == 1 && eq_k10_6(s) == 1) ? 10 :
  (klen == 10 && eq_k11_0(s) == 1 && eq_k11_6(s) == 1) ? 11 : -1;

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
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 115) in
  let a8 = w(a7, 264, 114) in
  let a9 = w(a8, 265, 99) in
  let a10 = w(a9, 266, 47) in
  let a11 = w(a10, 267, 109) in
  let a12 = w(a11, 268, 97) in
  let a13 = w(a12, 269, 105) in
  let a14 = w(a13, 270, 110) in
  let a15 = w(a14, 271, 46) in
  let a16 = w(a15, 272, 116) in
  let a17 = w(a16, 273, 115) in
  let a18 = w(a17, 274, 10) in
  a18;
fn load_c1(s:ints) -> ints =
  let a0 = w(s, 256, 109) in
  let a1 = w(a0, 257, 111) in
  let a2 = w(a1, 258, 100) in
  let a3 = w(a2, 259, 101) in
  let a4 = w(a3, 260, 58) in
  let a5 = w(a4, 261, 32) in
  let a6 = w(a5, 262, 112) in
  let a7 = w(a6, 263, 114) in
  let a8 = w(a7, 264, 111) in
  let a9 = w(a8, 265, 100) in
  let a10 = w(a9, 266, 117) in
  let a11 = w(a10, 267, 99) in
  let a12 = w(a11, 268, 116) in
  let a13 = w(a12, 269, 105) in
  let a14 = w(a13, 270, 111) in
  let a15 = w(a14, 271, 110) in
  let a16 = w(a15, 272, 10) in
  a16;
fn load_c2(s:ints) -> ints =
  let a0 = w(s, 256, 116) in
  let a1 = w(a0, 257, 97) in
  let a2 = w(a1, 258, 114) in
  let a3 = w(a2, 259, 103) in
  let a4 = w(a3, 260, 101) in
  let a5 = w(a4, 261, 116) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 101) in
  let a9 = w(a8, 265, 115) in
  let a10 = w(a9, 266, 50) in
  let a11 = w(a10, 267, 48) in
  let a12 = w(a11, 268, 50) in
  let a13 = w(a12, 269, 50) in
  let a14 = w(a13, 270, 10) in
  a14;
fn load_c3(s:ints) -> ints =
  let a0 = w(s, 256, 109) in
  let a1 = w(a0, 257, 105) in
  let a2 = w(a1, 258, 110) in
  let a3 = w(a2, 259, 105) in
  let a4 = w(a3, 260, 102) in
  let a5 = w(a4, 261, 121) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 116) in
  let a9 = w(a8, 265, 114) in
  let a10 = w(a9, 266, 117) in
  let a11 = w(a10, 267, 101) in
  let a12 = w(a11, 268, 10) in
  a12;
fn load_c4(s:ints) -> ints =
  let a0 = w(s, 256, 115) in
  let a1 = w(a0, 257, 111) in
  let a2 = w(a1, 258, 117) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 99) in
  let a5 = w(a4, 261, 101) in
  let a6 = w(a5, 262, 109) in
  let a7 = w(a6, 263, 97) in
  let a8 = w(a7, 264, 112) in
  let a9 = w(a8, 265, 58) in
  let a10 = w(a9, 266, 32) in
  let a11 = w(a10, 267, 105) in
  let a12 = w(a11, 268, 110) in
  let a13 = w(a12, 269, 108) in
  let a14 = w(a13, 270, 105) in
  let a15 = w(a14, 271, 110) in
  let a16 = w(a15, 272, 101) in
  let a17 = w(a16, 273, 10) in
  a17;
fn load_c5(s:ints) -> ints =
  let a0 = w(s, 256, 112) in
  let a1 = w(a0, 257, 108) in
  let a2 = w(a1, 258, 117) in
  let a3 = w(a2, 259, 103) in
  let a4 = w(a3, 260, 105) in
  let a5 = w(a4, 261, 110) in
  let a6 = w(a5, 262, 115) in
  let a7 = w(a6, 263, 58) in
  let a8 = w(a7, 264, 32) in
  let a9 = w(a8, 265, 91) in
  let a10 = w(a9, 266, 116) in
  let a11 = w(a10, 267, 115) in
  let a12 = w(a11, 268, 93) in
  let a13 = w(a12, 269, 10) in
  a13;
fn load_c6(s:ints) -> ints =
  let a0 = w(s, 256, 100) in
  let a1 = w(a0, 257, 101) in
  let a2 = w(a1, 258, 102) in
  let a3 = w(a2, 259, 105) in
  let a4 = w(a3, 260, 110) in
  let a5 = w(a4, 261, 101) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 123) in
  let a9 = w(a8, 265, 125) in
  let a10 = w(a9, 266, 10) in
  a10;
fn load_c7(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 120) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 101) in
  let a4 = w(a3, 260, 114) in
  let a5 = w(a4, 261, 110) in
  let a6 = w(a5, 262, 97) in
  let a7 = w(a6, 263, 108) in
  let a8 = w(a7, 264, 58) in
  let a9 = w(a8, 265, 32) in
  let a10 = w(a9, 266, 91) in
  let a11 = w(a10, 267, 98) in
  let a12 = w(a11, 268, 97) in
  let a13 = w(a12, 269, 99) in
  let a14 = w(a13, 270, 107) in
  let a15 = w(a14, 271, 98) in
  let a16 = w(a15, 272, 111) in
  let a17 = w(a16, 273, 110) in
  let a18 = w(a17, 274, 101) in
  let a19 = w(a18, 275, 93) in
  let a20 = w(a19, 276, 10) in
  a20;
fn load_c8(s:ints) -> ints =
  let a0 = w(s, 256, 102) in
  let a1 = w(a0, 257, 111) in
  let a2 = w(a1, 258, 114) in
  let a3 = w(a2, 259, 109) in
  let a4 = w(a3, 260, 97) in
  let a5 = w(a4, 261, 116) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 101) in
  let a9 = w(a8, 265, 115) in
  let a10 = w(a9, 266, 109) in
  let a11 = w(a10, 267, 10) in
  a11;
fn load_c9(s:ints) -> ints =
  let a0 = w(s, 256, 111) in
  let a1 = w(a0, 257, 117) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 100) in
  let a4 = w(a3, 260, 105) in
  let a5 = w(a4, 261, 114) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 100) in
  let a9 = w(a8, 265, 105) in
  let a10 = w(a9, 266, 115) in
  let a11 = w(a10, 267, 116) in
  let a12 = w(a11, 268, 10) in
  a12;
fn load_c10(s:ints) -> ints =
  let a0 = w(s, 256, 116) in
  let a1 = w(a0, 257, 115) in
  let a2 = w(a1, 258, 99) in
  let a3 = w(a2, 259, 111) in
  let a4 = w(a3, 260, 110) in
  let a5 = w(a4, 261, 102) in
  let a6 = w(a5, 262, 105) in
  let a7 = w(a6, 263, 103) in
  let a8 = w(a7, 264, 58) in
  let a9 = w(a8, 265, 32) in
  let a10 = w(a9, 266, 116) in
  let a11 = w(a10, 267, 115) in
  let a12 = w(a11, 268, 99) in
  let a13 = w(a12, 269, 111) in
  let a14 = w(a13, 270, 110) in
  let a15 = w(a14, 271, 102) in
  let a16 = w(a15, 272, 105) in
  let a17 = w(a16, 273, 103) in
  let a18 = w(a17, 274, 46) in
  let a19 = w(a18, 275, 106) in
  let a20 = w(a19, 276, 115) in
  let a21 = w(a20, 277, 111) in
  let a22 = w(a21, 278, 110) in
  let a23 = w(a22, 279, 10) in
  a23;
fn load_c11(s:ints) -> ints =
  let a0 = w(s, 256, 109) in
  let a1 = w(a0, 257, 97) in
  let a2 = w(a1, 258, 114) in
  let a3 = w(a2, 259, 105) in
  let a4 = w(a3, 260, 111) in
  let a5 = w(a4, 261, 110) in
  let a6 = w(a5, 262, 101) in
  let a7 = w(a6, 263, 116) in
  let a8 = w(a7, 264, 116) in
  let a9 = w(a8, 265, 101) in
  let a10 = w(a9, 266, 58) in
  let a11 = w(a10, 267, 32) in
  let a12 = w(a11, 268, 53) in
  let a13 = w(a12, 269, 46) in
  let a14 = w(a13, 270, 48) in
  let a15 = w(a14, 271, 10) in
  a15;
fn load_c12(s:ints) -> ints =
  let a0 = w(s, 256, 35) in
  let a1 = w(a0, 257, 32) in
  let a2 = w(a1, 258, 109) in
  let a3 = w(a2, 259, 97) in
  let a4 = w(a3, 260, 114) in
  let a5 = w(a4, 261, 105) in
  let a6 = w(a5, 262, 111) in
  let a7 = w(a6, 263, 110) in
  let a8 = w(a7, 264, 101) in
  let a9 = w(a8, 265, 116) in
  let a10 = w(a9, 266, 116) in
  let a11 = w(a10, 267, 101) in
  let a12 = w(a11, 268, 32) in
  let a13 = w(a12, 269, 99) in
  let a14 = w(a13, 270, 111) in
  let a15 = w(a14, 271, 110) in
  let a16 = w(a15, 272, 102) in
  let a17 = w(a16, 273, 105) in
  let a18 = w(a17, 274, 103) in
  let a19 = w(a18, 275, 10) in
  let a20 = w(a19, 276, 101) in
  let a21 = w(a20, 277, 110) in
  let a22 = w(a21, 278, 116) in
  let a23 = w(a22, 279, 114) in
  let a24 = w(a23, 280, 121) in
  let a25 = w(a24, 281, 58) in
  let a26 = w(a25, 282, 32) in
  let a27 = w(a26, 283, 115) in
  let a28 = w(a27, 284, 114) in
  let a29 = w(a28, 285, 99) in
  let a30 = w(a29, 286, 47) in
  let a31 = w(a30, 287, 105) in
  let a32 = w(a31, 288, 110) in
  let a33 = w(a32, 289, 100) in
  let a34 = w(a33, 290, 101) in
  let a35 = w(a34, 291, 120) in
  let a36 = w(a35, 292, 46) in
  let a37 = w(a36, 293, 116) in
  let a38 = w(a37, 294, 115) in
  let a39 = w(a38, 295, 10) in
  let a40 = w(a39, 296, 109) in
  let a41 = w(a40, 297, 111) in
  let a42 = w(a41, 298, 100) in
  let a43 = w(a42, 299, 101) in
  let a44 = w(a43, 300, 58) in
  let a45 = w(a44, 301, 32) in
  let a46 = w(a45, 302, 100) in
  let a47 = w(a46, 303, 101) in
  let a48 = w(a47, 304, 118) in
  let a49 = w(a48, 305, 101) in
  let a50 = w(a49, 306, 108) in
  let a51 = w(a50, 307, 111) in
  let a52 = w(a51, 308, 112) in
  let a53 = w(a52, 309, 109) in
  let a54 = w(a53, 310, 101) in
  let a55 = w(a54, 311, 110) in
  let a56 = w(a55, 312, 116) in
  let a57 = w(a56, 313, 10) in
  a57;
fn load_c13(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 115) in
  let a8 = w(a7, 264, 114) in
  let a9 = w(a8, 265, 99) in
  let a10 = w(a9, 266, 47) in
  let a11 = w(a10, 267, 97) in
  let a12 = w(a11, 268, 112) in
  let a13 = w(a12, 269, 112) in
  let a14 = w(a13, 270, 46) in
  let a15 = w(a14, 271, 116) in
  let a16 = w(a15, 272, 115) in
  let a17 = w(a16, 273, 13) in
  let a18 = w(a17, 274, 10) in
  let a19 = w(a18, 275, 109) in
  let a20 = w(a19, 276, 105) in
  let a21 = w(a20, 277, 110) in
  let a22 = w(a21, 278, 105) in
  let a23 = w(a22, 279, 102) in
  let a24 = w(a23, 280, 121) in
  let a25 = w(a24, 281, 58) in
  let a26 = w(a25, 282, 32) in
  let a27 = w(a26, 283, 102) in
  let a28 = w(a27, 284, 97) in
  let a29 = w(a28, 285, 108) in
  let a30 = w(a29, 286, 115) in
  let a31 = w(a30, 287, 101) in
  let a32 = w(a31, 288, 13) in
  let a33 = w(a32, 289, 10) in
  a33;
fn load_c14(s:ints) -> ints =
  let a0 = w(s, 256, 109) in
  let a1 = w(a0, 257, 97) in
  let a2 = w(a1, 258, 114) in
  let a3 = w(a2, 259, 105) in
  let a4 = w(a3, 260, 111) in
  let a5 = w(a4, 261, 110) in
  let a6 = w(a5, 262, 101) in
  let a7 = w(a6, 263, 116) in
  let a8 = w(a7, 264, 116) in
  let a9 = w(a8, 265, 101) in
  let a10 = w(a9, 266, 58) in
  let a11 = w(a10, 267, 32) in
  let a12 = w(a11, 268, 118) in
  let a13 = w(a12, 269, 53) in
  let a14 = w(a13, 270, 10) in
  let a15 = w(a14, 271, 35) in
  let a16 = w(a15, 272, 32) in
  let a17 = w(a16, 273, 105) in
  let a18 = w(a17, 274, 110) in
  let a19 = w(a18, 275, 108) in
  let a20 = w(a19, 276, 105) in
  let a21 = w(a20, 277, 110) in
  let a22 = w(a21, 278, 101) in
  let a23 = w(a22, 279, 10) in
  let a24 = w(a23, 280, 116) in
  let a25 = w(a24, 281, 97) in
  let a26 = w(a25, 282, 114) in
  let a27 = w(a26, 283, 103) in
  let a28 = w(a27, 284, 101) in
  let a29 = w(a28, 285, 116) in
  let a30 = w(a29, 286, 58) in
  let a31 = w(a30, 287, 32) in
  let a32 = w(a31, 288, 101) in
  let a33 = w(a32, 289, 115) in
  let a34 = w(a33, 290, 110) in
  let a35 = w(a34, 291, 101) in
  let a36 = w(a35, 292, 120) in
  let a37 = w(a36, 293, 116) in
  let a38 = w(a37, 294, 10) in
  a38;
fn load_c15(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 115) in
  let a8 = w(a7, 264, 114) in
  let a9 = w(a8, 265, 99) in
  let a10 = w(a9, 266, 47) in
  let a11 = w(a10, 267, 97) in
  let a12 = w(a11, 268, 46) in
  let a13 = w(a12, 269, 116) in
  let a14 = w(a13, 270, 115) in
  let a15 = w(a14, 271, 10) in
  let a16 = w(a15, 272, 109) in
  let a17 = w(a16, 273, 111) in
  let a18 = w(a17, 274, 100) in
  let a19 = w(a18, 275, 101) in
  let a20 = w(a19, 276, 58) in
  let a21 = w(a20, 277, 32) in
  let a22 = w(a21, 278, 112) in
  let a23 = w(a22, 279, 114) in
  let a24 = w(a23, 280, 111) in
  let a25 = w(a24, 281, 100) in
  let a26 = w(a25, 282, 10) in
  let a27 = w(a26, 283, 116) in
  let a28 = w(a27, 284, 97) in
  let a29 = w(a28, 285, 114) in
  let a30 = w(a29, 286, 103) in
  let a31 = w(a30, 287, 101) in
  let a32 = w(a31, 288, 116) in
  let a33 = w(a32, 289, 58) in
  let a34 = w(a33, 290, 32) in
  let a35 = w(a34, 291, 101) in
  let a36 = w(a35, 292, 115) in
  let a37 = w(a36, 293, 50) in
  let a38 = w(a37, 294, 48) in
  let a39 = w(a38, 295, 50) in
  let a40 = w(a39, 296, 48) in
  let a41 = w(a40, 297, 10) in
  let a42 = w(a41, 298, 109) in
  let a43 = w(a42, 299, 105) in
  let a44 = w(a43, 300, 110) in
  let a45 = w(a44, 301, 105) in
  let a46 = w(a45, 302, 102) in
  let a47 = w(a46, 303, 121) in
  let a48 = w(a47, 304, 58) in
  let a49 = w(a48, 305, 32) in
  let a50 = w(a49, 306, 116) in
  let a51 = w(a50, 307, 114) in
  let a52 = w(a51, 308, 117) in
  let a53 = w(a52, 309, 101) in
  let a54 = w(a53, 310, 10) in
  a54;
fn load_c16(s:ints) -> ints =
  let a0 = w(s, 256, 115) in
  let a1 = w(a0, 257, 111) in
  let a2 = w(a1, 258, 117) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 99) in
  let a5 = w(a4, 261, 101) in
  let a6 = w(a5, 262, 109) in
  let a7 = w(a6, 263, 97) in
  let a8 = w(a7, 264, 112) in
  let a9 = w(a8, 265, 58) in
  let a10 = w(a9, 266, 32) in
  let a11 = w(a10, 267, 116) in
  let a12 = w(a11, 268, 114) in
  let a13 = w(a12, 269, 117) in
  let a14 = w(a13, 270, 101) in
  let a15 = w(a14, 271, 10) in
  let a16 = w(a15, 272, 112) in
  let a17 = w(a16, 273, 108) in
  let a18 = w(a17, 274, 117) in
  let a19 = w(a18, 275, 103) in
  let a20 = w(a19, 276, 105) in
  let a21 = w(a20, 277, 110) in
  let a22 = w(a21, 278, 115) in
  let a23 = w(a22, 279, 58) in
  let a24 = w(a23, 280, 32) in
  let a25 = w(a24, 281, 112) in
  let a26 = w(a25, 282, 10) in
  let a27 = w(a26, 283, 100) in
  let a28 = w(a27, 284, 101) in
  let a29 = w(a28, 285, 102) in
  let a30 = w(a29, 286, 105) in
  let a31 = w(a30, 287, 110) in
  let a32 = w(a31, 288, 101) in
  let a33 = w(a32, 289, 58) in
  let a34 = w(a33, 290, 32) in
  let a35 = w(a34, 291, 100) in
  let a36 = w(a35, 292, 10) in
  let a37 = w(a36, 293, 101) in
  let a38 = w(a37, 294, 120) in
  let a39 = w(a38, 295, 116) in
  let a40 = w(a39, 296, 101) in
  let a41 = w(a40, 297, 114) in
  let a42 = w(a41, 298, 110) in
  let a43 = w(a42, 299, 97) in
  let a44 = w(a43, 300, 108) in
  let a45 = w(a44, 301, 58) in
  let a46 = w(a45, 302, 32) in
  let a47 = w(a46, 303, 101) in
  let a48 = w(a47, 304, 10) in
  a48;
fn load_c17(s:ints) -> ints =
  let a0 = w(s, 256, 102) in
  let a1 = w(a0, 257, 111) in
  let a2 = w(a1, 258, 114) in
  let a3 = w(a2, 259, 109) in
  let a4 = w(a3, 260, 97) in
  let a5 = w(a4, 261, 116) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 99) in
  let a9 = w(a8, 265, 106) in
  let a10 = w(a9, 266, 115) in
  let a11 = w(a10, 267, 10) in
  let a12 = w(a11, 268, 111) in
  let a13 = w(a12, 269, 117) in
  let a14 = w(a13, 270, 116) in
  let a15 = w(a14, 271, 100) in
  let a16 = w(a15, 272, 105) in
  let a17 = w(a16, 273, 114) in
  let a18 = w(a17, 274, 58) in
  let a19 = w(a18, 275, 32) in
  let a20 = w(a19, 276, 111) in
  let a21 = w(a20, 277, 117) in
  let a22 = w(a21, 278, 116) in
  let a23 = w(a22, 279, 10) in
  let a24 = w(a23, 280, 116) in
  let a25 = w(a24, 281, 115) in
  let a26 = w(a25, 282, 99) in
  let a27 = w(a26, 283, 111) in
  let a28 = w(a27, 284, 110) in
  let a29 = w(a28, 285, 102) in
  let a30 = w(a29, 286, 105) in
  let a31 = w(a30, 287, 103) in
  let a32 = w(a31, 288, 58) in
  let a33 = w(a32, 289, 32) in
  let a34 = w(a33, 290, 116) in
  let a35 = w(a34, 291, 115) in
  let a36 = w(a35, 292, 46) in
  let a37 = w(a36, 293, 106) in
  let a38 = w(a37, 294, 115) in
  let a39 = w(a38, 295, 111) in
  let a40 = w(a39, 296, 110) in
  let a41 = w(a40, 297, 10) in
  let a42 = w(a41, 298, 109) in
  let a43 = w(a42, 299, 97) in
  let a44 = w(a43, 300, 114) in
  let a45 = w(a44, 301, 105) in
  let a46 = w(a45, 302, 111) in
  let a47 = w(a46, 303, 110) in
  let a48 = w(a47, 304, 101) in
  let a49 = w(a48, 305, 116) in
  let a50 = w(a49, 306, 116) in
  let a51 = w(a50, 307, 101) in
  let a52 = w(a51, 308, 58) in
  let a53 = w(a52, 309, 32) in
  let a54 = w(a53, 310, 111) in
  let a55 = w(a54, 311, 110) in
  let a56 = w(a55, 312, 10) in
  a56;
fn load_c18(s:ints) -> ints =
  let a0 = w(s, 256, 35) in
  let a1 = w(a0, 257, 32) in
  let a2 = w(a1, 258, 111) in
  let a3 = w(a2, 259, 110) in
  let a4 = w(a3, 260, 108) in
  let a5 = w(a4, 261, 121) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 99) in
  let a8 = w(a7, 264, 111) in
  let a9 = w(a8, 265, 109) in
  let a10 = w(a9, 266, 109) in
  let a11 = w(a10, 267, 101) in
  let a12 = w(a11, 268, 110) in
  let a13 = w(a12, 269, 116) in
  let a14 = w(a13, 270, 10) in
  let a15 = w(a14, 271, 10) in
  a15;
fn load_c19(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 97) in
  let a8 = w(a7, 264, 10) in
  let a9 = w(a8, 265, 109) in
  let a10 = w(a9, 266, 111) in
  let a11 = w(a10, 267, 100) in
  let a12 = w(a11, 268, 101) in
  let a13 = w(a12, 269, 58) in
  let a14 = w(a13, 270, 32) in
  let a15 = w(a14, 271, 98) in
  let a16 = w(a15, 272, 10) in
  let a17 = w(a16, 273, 116) in
  let a18 = w(a17, 274, 97) in
  let a19 = w(a18, 275, 114) in
  let a20 = w(a19, 276, 103) in
  let a21 = w(a20, 277, 101) in
  let a22 = w(a21, 278, 116) in
  let a23 = w(a22, 279, 58) in
  let a24 = w(a23, 280, 32) in
  let a25 = w(a24, 281, 99) in
  let a26 = w(a25, 282, 10) in
  let a27 = w(a26, 283, 109) in
  let a28 = w(a27, 284, 105) in
  let a29 = w(a28, 285, 110) in
  let a30 = w(a29, 286, 105) in
  let a31 = w(a30, 287, 102) in
  let a32 = w(a31, 288, 121) in
  let a33 = w(a32, 289, 58) in
  let a34 = w(a33, 290, 32) in
  let a35 = w(a34, 291, 100) in
  let a36 = w(a35, 292, 10) in
  let a37 = w(a36, 293, 115) in
  let a38 = w(a37, 294, 111) in
  let a39 = w(a38, 295, 117) in
  let a40 = w(a39, 296, 114) in
  let a41 = w(a40, 297, 99) in
  let a42 = w(a41, 298, 101) in
  let a43 = w(a42, 299, 109) in
  let a44 = w(a43, 300, 97) in
  let a45 = w(a44, 301, 112) in
  let a46 = w(a45, 302, 58) in
  let a47 = w(a46, 303, 32) in
  let a48 = w(a47, 304, 101) in
  let a49 = w(a48, 305, 10) in
  let a50 = w(a49, 306, 112) in
  let a51 = w(a50, 307, 108) in
  let a52 = w(a51, 308, 117) in
  let a53 = w(a52, 309, 103) in
  let a54 = w(a53, 310, 105) in
  let a55 = w(a54, 311, 110) in
  let a56 = w(a55, 312, 115) in
  let a57 = w(a56, 313, 58) in
  let a58 = w(a57, 314, 32) in
  let a59 = w(a58, 315, 102) in
  let a60 = w(a59, 316, 10) in
  let a61 = w(a60, 317, 100) in
  let a62 = w(a61, 318, 101) in
  let a63 = w(a62, 319, 102) in
  let a64 = w(a63, 320, 105) in
  let a65 = w(a64, 321, 110) in
  let a66 = w(a65, 322, 101) in
  let a67 = w(a66, 323, 58) in
  let a68 = w(a67, 324, 32) in
  let a69 = w(a68, 325, 103) in
  let a70 = w(a69, 326, 10) in
  let a71 = w(a70, 327, 101) in
  let a72 = w(a71, 328, 120) in
  let a73 = w(a72, 329, 116) in
  let a74 = w(a73, 330, 101) in
  let a75 = w(a74, 331, 114) in
  let a76 = w(a75, 332, 110) in
  let a77 = w(a76, 333, 97) in
  let a78 = w(a77, 334, 108) in
  let a79 = w(a78, 335, 58) in
  let a80 = w(a79, 336, 32) in
  let a81 = w(a80, 337, 104) in
  let a82 = w(a81, 338, 10) in
  let a83 = w(a82, 339, 102) in
  let a84 = w(a83, 340, 111) in
  let a85 = w(a84, 341, 114) in
  let a86 = w(a85, 342, 109) in
  let a87 = w(a86, 343, 97) in
  let a88 = w(a87, 344, 116) in
  let a89 = w(a88, 345, 58) in
  let a90 = w(a89, 346, 32) in
  let a91 = w(a90, 347, 105) in
  let a92 = w(a91, 348, 10) in
  let a93 = w(a92, 349, 111) in
  let a94 = w(a93, 350, 117) in
  let a95 = w(a94, 351, 116) in
  let a96 = w(a95, 352, 100) in
  let a97 = w(a96, 353, 105) in
  let a98 = w(a97, 354, 114) in
  let a99 = w(a98, 355, 58) in
  let a100 = w(a99, 356, 32) in
  let a101 = w(a100, 357, 106) in
  let a102 = w(a101, 358, 10) in
  let a103 = w(a102, 359, 116) in
  let a104 = w(a103, 360, 115) in
  let a105 = w(a104, 361, 99) in
  let a106 = w(a105, 362, 111) in
  let a107 = w(a106, 363, 110) in
  let a108 = w(a107, 364, 102) in
  let a109 = w(a108, 365, 105) in
  let a110 = w(a109, 366, 103) in
  let a111 = w(a110, 367, 58) in
  let a112 = w(a111, 368, 32) in
  let a113 = w(a112, 369, 107) in
  let a114 = w(a113, 370, 10) in
  let a115 = w(a114, 371, 109) in
  let a116 = w(a115, 372, 97) in
  let a117 = w(a116, 373, 114) in
  let a118 = w(a117, 374, 105) in
  let a119 = w(a118, 375, 111) in
  let a120 = w(a119, 376, 110) in
  let a121 = w(a120, 377, 101) in
  let a122 = w(a121, 378, 116) in
  let a123 = w(a122, 379, 116) in
  let a124 = w(a123, 380, 101) in
  let a125 = w(a124, 381, 58) in
  let a126 = w(a125, 382, 32) in
  let a127 = w(a126, 383, 108) in
  let a128 = w(a127, 384, 10) in
  a128;
fn load_c20(s:ints) -> ints =
  let a0 = w(s, 256, 117) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 107) in
  let a3 = w(a2, 259, 110) in
  let a4 = w(a3, 260, 111) in
  let a5 = w(a4, 261, 119) in
  let a6 = w(a5, 262, 110) in
  let a7 = w(a6, 263, 58) in
  let a8 = w(a7, 264, 32) in
  let a9 = w(a8, 265, 116) in
  let a10 = w(a9, 266, 114) in
  let a11 = w(a10, 267, 117) in
  let a12 = w(a11, 268, 101) in
  let a13 = w(a12, 269, 10) in
  a13;
fn load_c21(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 97) in
  let a8 = w(a7, 264, 10) in
  let a9 = w(a8, 265, 101) in
  let a10 = w(a9, 266, 110) in
  let a11 = w(a10, 267, 116) in
  let a12 = w(a11, 268, 114) in
  let a13 = w(a12, 269, 121) in
  let a14 = w(a13, 270, 58) in
  let a15 = w(a14, 271, 32) in
  let a16 = w(a15, 272, 98) in
  let a17 = w(a16, 273, 10) in
  a17;
fn load_c22(s:ints) -> ints =
  let a0 = w(s, 256, 109) in
  let a1 = w(a0, 257, 111) in
  let a2 = w(a1, 258, 100) in
  let a3 = w(a2, 259, 101) in
  let a4 = w(a3, 260, 58) in
  let a5 = w(a4, 261, 32) in
  let a6 = w(a5, 262, 97) in
  let a7 = w(a6, 263, 10) in
  let a8 = w(a7, 264, 109) in
  let a9 = w(a8, 265, 111) in
  let a10 = w(a9, 266, 100) in
  let a11 = w(a10, 267, 101) in
  let a12 = w(a11, 268, 58) in
  let a13 = w(a12, 269, 32) in
  let a14 = w(a13, 270, 98) in
  let a15 = w(a14, 271, 10) in
  a15;
fn load_c23(s:ints) -> ints =
  let a0 = w(s, 256, 116) in
  let a1 = w(a0, 257, 97) in
  let a2 = w(a1, 258, 114) in
  let a3 = w(a2, 259, 103) in
  let a4 = w(a3, 260, 101) in
  let a5 = w(a4, 261, 116) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 97) in
  let a9 = w(a8, 265, 10) in
  let a10 = w(a9, 266, 116) in
  let a11 = w(a10, 267, 97) in
  let a12 = w(a11, 268, 114) in
  let a13 = w(a12, 269, 103) in
  let a14 = w(a13, 270, 101) in
  let a15 = w(a14, 271, 116) in
  let a16 = w(a15, 272, 58) in
  let a17 = w(a16, 273, 32) in
  let a18 = w(a17, 274, 98) in
  let a19 = w(a18, 275, 10) in
  a19;
fn load_c24(s:ints) -> ints =
  let a0 = w(s, 256, 109) in
  let a1 = w(a0, 257, 105) in
  let a2 = w(a1, 258, 110) in
  let a3 = w(a2, 259, 105) in
  let a4 = w(a3, 260, 102) in
  let a5 = w(a4, 261, 121) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 97) in
  let a9 = w(a8, 265, 10) in
  let a10 = w(a9, 266, 109) in
  let a11 = w(a10, 267, 105) in
  let a12 = w(a11, 268, 110) in
  let a13 = w(a12, 269, 105) in
  let a14 = w(a13, 270, 102) in
  let a15 = w(a14, 271, 121) in
  let a16 = w(a15, 272, 58) in
  let a17 = w(a16, 273, 32) in
  let a18 = w(a17, 274, 98) in
  let a19 = w(a18, 275, 10) in
  a19;
fn load_c25(s:ints) -> ints =
  let a0 = w(s, 256, 115) in
  let a1 = w(a0, 257, 111) in
  let a2 = w(a1, 258, 117) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 99) in
  let a5 = w(a4, 261, 101) in
  let a6 = w(a5, 262, 109) in
  let a7 = w(a6, 263, 97) in
  let a8 = w(a7, 264, 112) in
  let a9 = w(a8, 265, 58) in
  let a10 = w(a9, 266, 32) in
  let a11 = w(a10, 267, 97) in
  let a12 = w(a11, 268, 10) in
  let a13 = w(a12, 269, 115) in
  let a14 = w(a13, 270, 111) in
  let a15 = w(a14, 271, 117) in
  let a16 = w(a15, 272, 114) in
  let a17 = w(a16, 273, 99) in
  let a18 = w(a17, 274, 101) in
  let a19 = w(a18, 275, 109) in
  let a20 = w(a19, 276, 97) in
  let a21 = w(a20, 277, 112) in
  let a22 = w(a21, 278, 58) in
  let a23 = w(a22, 279, 32) in
  let a24 = w(a23, 280, 98) in
  let a25 = w(a24, 281, 10) in
  a25;
fn load_c26(s:ints) -> ints =
  let a0 = w(s, 256, 112) in
  let a1 = w(a0, 257, 108) in
  let a2 = w(a1, 258, 117) in
  let a3 = w(a2, 259, 103) in
  let a4 = w(a3, 260, 105) in
  let a5 = w(a4, 261, 110) in
  let a6 = w(a5, 262, 115) in
  let a7 = w(a6, 263, 58) in
  let a8 = w(a7, 264, 32) in
  let a9 = w(a8, 265, 97) in
  let a10 = w(a9, 266, 10) in
  let a11 = w(a10, 267, 112) in
  let a12 = w(a11, 268, 108) in
  let a13 = w(a12, 269, 117) in
  let a14 = w(a13, 270, 103) in
  let a15 = w(a14, 271, 105) in
  let a16 = w(a15, 272, 110) in
  let a17 = w(a16, 273, 115) in
  let a18 = w(a17, 274, 58) in
  let a19 = w(a18, 275, 32) in
  let a20 = w(a19, 276, 98) in
  let a21 = w(a20, 277, 10) in
  a21;
fn load_c27(s:ints) -> ints =
  let a0 = w(s, 256, 100) in
  let a1 = w(a0, 257, 101) in
  let a2 = w(a1, 258, 102) in
  let a3 = w(a2, 259, 105) in
  let a4 = w(a3, 260, 110) in
  let a5 = w(a4, 261, 101) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 97) in
  let a9 = w(a8, 265, 10) in
  let a10 = w(a9, 266, 100) in
  let a11 = w(a10, 267, 101) in
  let a12 = w(a11, 268, 102) in
  let a13 = w(a12, 269, 105) in
  let a14 = w(a13, 270, 110) in
  let a15 = w(a14, 271, 101) in
  let a16 = w(a15, 272, 58) in
  let a17 = w(a16, 273, 32) in
  let a18 = w(a17, 274, 98) in
  let a19 = w(a18, 275, 10) in
  a19;
fn load_c28(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 120) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 101) in
  let a4 = w(a3, 260, 114) in
  let a5 = w(a4, 261, 110) in
  let a6 = w(a5, 262, 97) in
  let a7 = w(a6, 263, 108) in
  let a8 = w(a7, 264, 58) in
  let a9 = w(a8, 265, 32) in
  let a10 = w(a9, 266, 97) in
  let a11 = w(a10, 267, 10) in
  let a12 = w(a11, 268, 101) in
  let a13 = w(a12, 269, 120) in
  let a14 = w(a13, 270, 116) in
  let a15 = w(a14, 271, 101) in
  let a16 = w(a15, 272, 114) in
  let a17 = w(a16, 273, 110) in
  let a18 = w(a17, 274, 97) in
  let a19 = w(a18, 275, 108) in
  let a20 = w(a19, 276, 58) in
  let a21 = w(a20, 277, 32) in
  let a22 = w(a21, 278, 98) in
  let a23 = w(a22, 279, 10) in
  a23;
fn load_c29(s:ints) -> ints =
  let a0 = w(s, 256, 102) in
  let a1 = w(a0, 257, 111) in
  let a2 = w(a1, 258, 114) in
  let a3 = w(a2, 259, 109) in
  let a4 = w(a3, 260, 97) in
  let a5 = w(a4, 261, 116) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 97) in
  let a9 = w(a8, 265, 10) in
  let a10 = w(a9, 266, 102) in
  let a11 = w(a10, 267, 111) in
  let a12 = w(a11, 268, 114) in
  let a13 = w(a12, 269, 109) in
  let a14 = w(a13, 270, 97) in
  let a15 = w(a14, 271, 116) in
  let a16 = w(a15, 272, 58) in
  let a17 = w(a16, 273, 32) in
  let a18 = w(a17, 274, 98) in
  let a19 = w(a18, 275, 10) in
  a19;
fn load_c30(s:ints) -> ints =
  let a0 = w(s, 256, 111) in
  let a1 = w(a0, 257, 117) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 100) in
  let a4 = w(a3, 260, 105) in
  let a5 = w(a4, 261, 114) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 97) in
  let a9 = w(a8, 265, 10) in
  let a10 = w(a9, 266, 111) in
  let a11 = w(a10, 267, 117) in
  let a12 = w(a11, 268, 116) in
  let a13 = w(a12, 269, 100) in
  let a14 = w(a13, 270, 105) in
  let a15 = w(a14, 271, 114) in
  let a16 = w(a15, 272, 58) in
  let a17 = w(a16, 273, 32) in
  let a18 = w(a17, 274, 98) in
  let a19 = w(a18, 275, 10) in
  a19;
fn load_c31(s:ints) -> ints =
  let a0 = w(s, 256, 116) in
  let a1 = w(a0, 257, 115) in
  let a2 = w(a1, 258, 99) in
  let a3 = w(a2, 259, 111) in
  let a4 = w(a3, 260, 110) in
  let a5 = w(a4, 261, 102) in
  let a6 = w(a5, 262, 105) in
  let a7 = w(a6, 263, 103) in
  let a8 = w(a7, 264, 58) in
  let a9 = w(a8, 265, 32) in
  let a10 = w(a9, 266, 97) in
  let a11 = w(a10, 267, 10) in
  let a12 = w(a11, 268, 116) in
  let a13 = w(a12, 269, 115) in
  let a14 = w(a13, 270, 99) in
  let a15 = w(a14, 271, 111) in
  let a16 = w(a15, 272, 110) in
  let a17 = w(a16, 273, 102) in
  let a18 = w(a17, 274, 105) in
  let a19 = w(a18, 275, 103) in
  let a20 = w(a19, 276, 58) in
  let a21 = w(a20, 277, 32) in
  let a22 = w(a21, 278, 98) in
  let a23 = w(a22, 279, 10) in
  a23;
fn load_c32(s:ints) -> ints =
  let a0 = w(s, 256, 109) in
  let a1 = w(a0, 257, 97) in
  let a2 = w(a1, 258, 114) in
  let a3 = w(a2, 259, 105) in
  let a4 = w(a3, 260, 111) in
  let a5 = w(a4, 261, 110) in
  let a6 = w(a5, 262, 101) in
  let a7 = w(a6, 263, 116) in
  let a8 = w(a7, 264, 116) in
  let a9 = w(a8, 265, 101) in
  let a10 = w(a9, 266, 58) in
  let a11 = w(a10, 267, 32) in
  let a12 = w(a11, 268, 49) in
  let a13 = w(a12, 269, 10) in
  let a14 = w(a13, 270, 109) in
  let a15 = w(a14, 271, 97) in
  let a16 = w(a15, 272, 114) in
  let a17 = w(a16, 273, 105) in
  let a18 = w(a17, 274, 111) in
  let a19 = w(a18, 275, 110) in
  let a20 = w(a19, 276, 101) in
  let a21 = w(a20, 277, 116) in
  let a22 = w(a21, 278, 116) in
  let a23 = w(a22, 279, 101) in
  let a24 = w(a23, 280, 58) in
  let a25 = w(a24, 281, 32) in
  let a26 = w(a25, 282, 50) in
  let a27 = w(a26, 283, 10) in
  a27;
fn load_c33(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 97) in
  let a8 = w(a7, 264, 9) in
  let a9 = w(a8, 265, 35) in
  let a10 = w(a9, 266, 32) in
  let a11 = w(a10, 267, 116) in
  let a12 = w(a11, 268, 97) in
  let a13 = w(a12, 269, 98) in
  let a14 = w(a13, 270, 10) in
  a14;
fn load_c34(s:ints) -> ints =
  let a0 = w(s, 256, 9) in
  let a1 = w(a0, 257, 101) in
  let a2 = w(a1, 258, 110) in
  let a3 = w(a2, 259, 116) in
  let a4 = w(a3, 260, 114) in
  let a5 = w(a4, 261, 121) in
  let a6 = w(a5, 262, 58) in
  let a7 = w(a6, 263, 32) in
  let a8 = w(a7, 264, 97) in
  let a9 = w(a8, 265, 10) in
  a9;
fn load_c35(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 97) in
  let a8 = w(a7, 264, 13) in
  a8;
fn load_c36(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 97) in
  let a8 = w(a7, 264, 13) in
  let a9 = w(a8, 265, 98) in
  let a10 = w(a9, 266, 58) in
  let a11 = w(a10, 267, 32) in
  let a12 = w(a11, 268, 99) in
  let a13 = w(a12, 269, 10) in
  a13;
fn load_c37(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 1) in
  let a8 = w(a7, 264, 98) in
  let a9 = w(a8, 265, 97) in
  let a10 = w(a9, 266, 100) in
  let a11 = w(a10, 267, 10) in
  a11;
fn load_c38(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 127) in
  let a8 = w(a7, 264, 100) in
  let a9 = w(a8, 265, 101) in
  let a10 = w(a9, 266, 108) in
  let a11 = w(a10, 267, 10) in
  a11;
fn load_c39(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 95) in
  let a6 = w(a5, 262, 101) in
  let a7 = w(a6, 263, 120) in
  let a8 = w(a7, 264, 116) in
  let a9 = w(a8, 265, 114) in
  let a10 = w(a9, 266, 97) in
  let a11 = w(a10, 267, 58) in
  let a12 = w(a11, 268, 32) in
  let a13 = w(a12, 269, 49) in
  let a14 = w(a13, 270, 10) in
  a14;
fn load_c40(s:ints) -> ints =
  let a0 = w(s, 256, 109) in
  let a1 = w(a0, 257, 97) in
  let a2 = w(a1, 258, 114) in
  let a3 = w(a2, 259, 105) in
  let a4 = w(a3, 260, 111) in
  let a5 = w(a4, 261, 110) in
  let a6 = w(a5, 262, 101) in
  let a7 = w(a6, 263, 116) in
  let a8 = w(a7, 264, 116) in
  let a9 = w(a8, 265, 101) in
  let a10 = w(a9, 266, 95) in
  let a11 = w(a10, 267, 99) in
  let a12 = w(a11, 268, 102) in
  let a13 = w(a12, 269, 103) in
  let a14 = w(a13, 270, 58) in
  let a15 = w(a14, 271, 32) in
  let a16 = w(a15, 272, 49) in
  let a17 = w(a16, 273, 10) in
  a17;
fn load_c41(s:ints) -> ints =
  let a0 = w(s, 256, 58) in
  let a1 = w(a0, 257, 32) in
  let a2 = w(a1, 258, 110) in
  let a3 = w(a2, 259, 111) in
  let a4 = w(a3, 260, 95) in
  let a5 = w(a4, 261, 107) in
  let a6 = w(a5, 262, 101) in
  let a7 = w(a6, 263, 121) in
  let a8 = w(a7, 264, 10) in
  a8;
fn load_c42(s:ints) -> ints =
  let a0 = w(s, 256, 110) in
  let a1 = w(a0, 257, 111) in
  let a2 = w(a1, 258, 95) in
  let a3 = w(a2, 259, 99) in
  let a4 = w(a3, 260, 111) in
  let a5 = w(a4, 261, 108) in
  let a6 = w(a5, 262, 111) in
  let a7 = w(a6, 263, 110) in
  let a8 = w(a7, 264, 10) in
  a8;
fn load_c43(s:ints) -> ints =
  let a0 = w(s, 256, 32) in
  let a1 = w(a0, 257, 32) in
  let a2 = w(a1, 258, 101) in
  let a3 = w(a2, 259, 110) in
  let a4 = w(a3, 260, 116) in
  let a5 = w(a4, 261, 114) in
  let a6 = w(a5, 262, 121) in
  let a7 = w(a6, 263, 58) in
  let a8 = w(a7, 264, 32) in
  let a9 = w(a8, 265, 105) in
  let a10 = w(a9, 266, 110) in
  let a11 = w(a10, 267, 100) in
  let a12 = w(a11, 268, 101) in
  let a13 = w(a12, 269, 110) in
  let a14 = w(a13, 270, 116) in
  let a15 = w(a14, 271, 101) in
  let a16 = w(a15, 272, 100) in
  let a17 = w(a16, 273, 10) in
  a17;
fn load_c44(s:ints) -> ints =
  let a0 = w(s, 256, 102) in
  let a1 = w(a0, 257, 111) in
  let a2 = w(a1, 258, 111) in
  let a3 = w(a2, 259, 58) in
  let a4 = w(a3, 260, 32) in
  let a5 = w(a4, 261, 98) in
  let a6 = w(a5, 262, 97) in
  let a7 = w(a6, 263, 114) in
  let a8 = w(a7, 264, 10) in
  let a9 = w(a8, 265, 98) in
  let a10 = w(a9, 266, 97) in
  let a11 = w(a10, 267, 122) in
  let a12 = w(a11, 268, 58) in
  let a13 = w(a12, 269, 32) in
  let a14 = w(a13, 270, 113) in
  let a15 = w(a14, 271, 117) in
  let a16 = w(a15, 272, 120) in
  let a17 = w(a16, 273, 10) in
  a17;
fn load_c45(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 97) in
  let a8 = w(a7, 264, 10) in
  let a9 = w(a8, 265, 117) in
  let a10 = w(a9, 266, 110) in
  let a11 = w(a10, 267, 107) in
  let a12 = w(a11, 268, 110) in
  let a13 = w(a12, 269, 111) in
  let a14 = w(a13, 270, 119) in
  let a15 = w(a14, 271, 110) in
  let a16 = w(a15, 272, 95) in
  let a17 = w(a16, 273, 107) in
  let a18 = w(a17, 274, 101) in
  let a19 = w(a18, 275, 121) in
  let a20 = w(a19, 276, 58) in
  let a21 = w(a20, 277, 32) in
  let a22 = w(a21, 278, 98) in
  let a23 = w(a22, 279, 10) in
  a23;
fn load_c46(s:ints) -> ints =
  let a0 = w(s, 256, 101) in
  let a1 = w(a0, 257, 110) in
  let a2 = w(a1, 258, 116) in
  let a3 = w(a2, 259, 114) in
  let a4 = w(a3, 260, 121) in
  let a5 = w(a4, 261, 58) in
  let a6 = w(a5, 262, 32) in
  let a7 = w(a6, 263, 111) in
  let a8 = w(a7, 264, 107) in
  let a9 = w(a8, 265, 10) in
  let a10 = w(a9, 266, 109) in
  let a11 = w(a10, 267, 111) in
  let a12 = w(a11, 268, 100) in
  let a13 = w(a12, 269, 101) in
  let a14 = w(a13, 270, 58) in
  let a15 = w(a14, 271, 32) in
  let a16 = w(a15, 272, 111) in
  let a17 = w(a16, 273, 107) in
  let a18 = w(a17, 274, 10) in
  let a19 = w(a18, 275, 100) in
  let a20 = w(a19, 276, 117) in
  let a21 = w(a20, 277, 112) in
  let a22 = w(a21, 278, 58) in
  let a23 = w(a22, 279, 32) in
  let a24 = w(a23, 280, 49) in
  let a25 = w(a24, 281, 10) in
  a25;
fn load_c47(s:ints) -> ints =
  let a0 = w(s, 256, 109) in
  let a1 = w(a0, 257, 97) in
  let a2 = w(a1, 258, 114) in
  let a3 = w(a2, 259, 105) in
  let a4 = w(a3, 260, 111) in
  let a5 = w(a4, 261, 110) in
  let a6 = w(a5, 262, 101) in
  let a7 = w(a6, 263, 116) in
  let a8 = w(a7, 264, 116) in
  let a9 = w(a8, 265, 101) in
  let a10 = w(a9, 266, 58) in
  let a11 = w(a10, 267, 32) in
  let a12 = w(a11, 268, 111) in
  let a13 = w(a12, 269, 107) in
  let a14 = w(a13, 270, 10) in
  let a15 = w(a14, 271, 0) in
  let a16 = w(a15, 272, 110) in
  let a17 = w(a16, 273, 117) in
  let a18 = w(a17, 274, 108) in
  let a19 = w(a18, 275, 108) in
  let a20 = w(a19, 276, 58) in
  let a21 = w(a20, 277, 32) in
  let a22 = w(a21, 278, 49) in
  let a23 = w(a22, 279, 10) in
  a23;

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in let r0 = run_case(l0, 0, 19, 1) in
  let l1 = load_c1(r0) in let r1 = run_case(l1, 1, 17, 1) in
  let l2 = load_c2(r1) in let r2 = run_case(l2, 2, 15, 1) in
  let l3 = load_c3(r2) in let r3 = run_case(l3, 3, 13, 1) in
  let l4 = load_c4(r3) in let r4 = run_case(l4, 4, 18, 1) in
  let l5 = load_c5(r4) in let r5 = run_case(l5, 5, 14, 1) in
  let l6 = load_c6(r5) in let r6 = run_case(l6, 6, 11, 1) in
  let l7 = load_c7(r6) in let r7 = run_case(l7, 7, 21, 1) in
  let l8 = load_c8(r7) in let r8 = run_case(l8, 8, 12, 1) in
  let l9 = load_c9(r8) in let r9 = run_case(l9, 9, 13, 1) in
  let l10 = load_c10(r9) in let r10 = run_case(l10, 10, 24, 1) in
  let l11 = load_c11(r10) in let r11 = run_case(l11, 11, 16, 1) in
  let l12 = load_c12(r11) in let r12 = run_case(l12, 12, 58, 1) in
  let l13 = load_c13(r12) in let r13 = run_case(l13, 13, 34, 1) in
  let l14 = load_c14(r13) in let r14 = run_case(l14, 14, 39, 1) in
  let l15 = load_c15(r14) in let r15 = run_case(l15, 15, 55, 1) in
  let l16 = load_c16(r15) in let r16 = run_case(l16, 16, 49, 1) in
  let l17 = load_c17(r16) in let r17 = run_case(l17, 17, 57, 1) in
  let l18 = load_c18(r17) in let r18 = run_case(l18, 18, 16, 1) in
  let l19 = load_c19(r18) in let r19 = run_case(l19, 19, 129, 1) in
  let l20 = load_c20(r19) in let r20 = run_case(l20, 20, 14, 0) in
  let l21 = load_c21(r20) in let r21 = run_case(l21, 21, 18, 0) in
  let l22 = load_c22(r21) in let r22 = run_case(l22, 22, 16, 0) in
  let l23 = load_c23(r22) in let r23 = run_case(l23, 23, 20, 0) in
  let l24 = load_c24(r23) in let r24 = run_case(l24, 24, 20, 0) in
  let l25 = load_c25(r24) in let r25 = run_case(l25, 25, 26, 0) in
  let l26 = load_c26(r25) in let r26 = run_case(l26, 26, 22, 0) in
  let l27 = load_c27(r26) in let r27 = run_case(l27, 27, 20, 0) in
  let l28 = load_c28(r27) in let r28 = run_case(l28, 28, 24, 0) in
  let l29 = load_c29(r28) in let r29 = run_case(l29, 29, 20, 0) in
  let l30 = load_c30(r29) in let r30 = run_case(l30, 30, 20, 0) in
  let l31 = load_c31(r30) in let r31 = run_case(l31, 31, 24, 0) in
  let l32 = load_c32(r31) in let r32 = run_case(l32, 32, 28, 0) in
  let l33 = load_c33(r32) in let r33 = run_case(l33, 33, 15, 0) in
  let l34 = load_c34(r33) in let r34 = run_case(l34, 34, 10, 0) in
  let l35 = load_c35(r34) in let r35 = run_case(l35, 35, 9, 0) in
  let l36 = load_c36(r35) in let r36 = run_case(l36, 36, 14, 0) in
  let l37 = load_c37(r36) in let r37 = run_case(l37, 37, 12, 0) in
  let l38 = load_c38(r37) in let r38 = run_case(l38, 38, 12, 0) in
  let l39 = load_c39(r38) in let r39 = run_case(l39, 39, 15, 0) in
  let l40 = load_c40(r39) in let r40 = run_case(l40, 40, 18, 0) in
  let l41 = load_c41(r40) in let r41 = run_case(l41, 41, 9, 0) in
  let l42 = load_c42(r41) in let r42 = run_case(l42, 42, 9, 0) in
  let l43 = load_c43(r42) in let r43 = run_case(l43, 43, 18, 0) in
  let l44 = load_c44(r43) in let r44 = run_case(l44, 44, 18, 0) in
  let l45 = load_c45(r44) in let r45 = run_case(l45, 45, 24, 0) in
  let l46 = load_c46(r45) in let r46 = run_case(l46, 46, 26, 0) in
  let l47 = load_c47(r46) in let r47 = run_case(l47, 47, 24, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0, 0) in
  let sc2 = w(sc1, 61, 48) in
  w(sc2, 62, 1297239636);
