// blitz-yaml-cfg-hdr-pure-gs — Blitz.js full-stack framework YAML config header validator (MAGIC=0x424C545A "BLTZ")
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
fn eq_k4_1(s:ints) -> int = (r(s, 134) == 109 && r(s, 135) == 97 && r(s, 136) == 112) ? 1 : 0;
fn eq_k5_0(s:ints) -> int = (r(s, 128) == 112 && r(s, 129) == 108 && r(s, 130) == 117 && r(s, 131) == 103 && r(s, 132) == 105 && r(s, 133) == 110) ? 1 : 0;
fn eq_k5_1(s:ints) -> int = (r(s, 134) == 115) ? 1 : 0;
fn eq_k6_0(s:ints) -> int = (r(s, 128) == 100 && r(s, 129) == 101 && r(s, 130) == 102 && r(s, 131) == 105 && r(s, 132) == 110 && r(s, 133) == 101) ? 1 : 0;
fn eq_k7_0(s:ints) -> int = (r(s, 128) == 101 && r(s, 129) == 120 && r(s, 130) == 116 && r(s, 131) == 101 && r(s, 132) == 114 && r(s, 133) == 110) ? 1 : 0;
fn eq_k7_1(s:ints) -> int = (r(s, 134) == 97 && r(s, 135) == 108) ? 1 : 0;
fn eq_k8_0(s:ints) -> int = (r(s, 128) == 102 && r(s, 129) == 111 && r(s, 130) == 114 && r(s, 131) == 109 && r(s, 132) == 97 && r(s, 133) == 116) ? 1 : 0;
fn eq_k9_0(s:ints) -> int = (r(s, 128) == 111 && r(s, 129) == 117 && r(s, 130) == 116 && r(s, 131) == 100 && r(s, 132) == 105 && r(s, 133) == 114) ? 1 : 0;
fn eq_k10_0(s:ints) -> int = (r(s, 128) == 116 && r(s, 129) == 115 && r(s, 130) == 99 && r(s, 131) == 111 && r(s, 132) == 110 && r(s, 133) == 102) ? 1 : 0;
fn eq_k10_1(s:ints) -> int = (r(s, 134) == 105 && r(s, 135) == 103) ? 1 : 0;
fn eq_k11_0(s:ints) -> int = (r(s, 128) == 98 && r(s, 129) == 108 && r(s, 130) == 105 && r(s, 131) == 116 && r(s, 132) == 122) ? 1 : 0;

fn match_key(s:ints, len:int) -> int =
  (len == 5 && eq_k0_0(s) == 1) ? 0 :
  (len == 4 && eq_k1_0(s) == 1) ? 1 :
  (len == 6 && eq_k2_0(s) == 1) ? 2 :
  (len == 6 && eq_k3_0(s) == 1) ? 3 :
  (len == 9 && eq_k4_0(s) == 1 && eq_k4_1(s) == 1) ? 4 :
  (len == 7 && eq_k5_0(s) == 1 && eq_k5_1(s) == 1) ? 5 :
  (len == 6 && eq_k6_0(s) == 1) ? 6 :
  (len == 8 && eq_k7_0(s) == 1 && eq_k7_1(s) == 1) ? 7 :
  (len == 6 && eq_k8_0(s) == 1) ? 8 :
  (len == 6 && eq_k9_0(s) == 1) ? 9 :
  (len == 8 && eq_k10_0(s) == 1 && eq_k10_1(s) == 1) ? 10 :
  (len == 5 && eq_k11_0(s) == 1) ? 11 :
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

fn load_c0(s:ints) -> ints = s;
fn load_c1(s:ints) -> ints =
  let x0 = w(s, 256, 35) in
  let x1 = w(x0, 257, 32) in
  let x2 = w(x1, 258, 98) in
  let x3 = w(x2, 259, 108) in
  let x4 = w(x3, 260, 105) in
  let x5 = w(x4, 261, 116) in
  let x6 = w(x5, 262, 122) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 121) in
  let x9 = w(x8, 265, 97) in
  let x10 = w(x9, 266, 109) in
  let x11 = w(x10, 267, 108) in
  let x12 = w(x11, 268, 32) in
  let x13 = w(x12, 269, 99) in
  let x14 = w(x13, 270, 111) in
  let x15 = w(x14, 271, 110) in
  let x16 = w(x15, 272, 102) in
  let x17 = w(x16, 273, 105) in
  let x18 = w(x17, 274, 103) in
  let x19 = w(x18, 275, 10) in
  x19;
fn load_c2(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 112) in
  let x9 = w(x8, 265, 112) in
  let x10 = w(x9, 266, 47) in
  let x11 = w(x10, 267, 112) in
  let x12 = w(x11, 268, 97) in
  let x13 = w(x12, 269, 103) in
  let x14 = w(x13, 270, 101) in
  let x15 = w(x14, 271, 115) in
  let x16 = w(x15, 272, 47) in
  let x17 = w(x16, 273, 105) in
  let x18 = w(x17, 274, 110) in
  let x19 = w(x18, 275, 100) in
  let x20 = w(x19, 276, 101) in
  let x21 = w(x20, 277, 120) in
  let x22 = w(x21, 278, 46) in
  let x23 = w(x22, 279, 116) in
  let x24 = w(x23, 280, 115) in
  let x25 = w(x24, 281, 120) in
  let x26 = w(x25, 282, 10) in
  x26;
fn load_c3(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 112) in
  let x9 = w(x8, 265, 112) in
  let x10 = w(x9, 266, 47) in
  let x11 = w(x10, 267, 112) in
  let x12 = w(x11, 268, 97) in
  let x13 = w(x12, 269, 103) in
  let x14 = w(x13, 270, 101) in
  let x15 = w(x14, 271, 115) in
  let x16 = w(x15, 272, 47) in
  let x17 = w(x16, 273, 105) in
  let x18 = w(x17, 274, 110) in
  let x19 = w(x18, 275, 100) in
  let x20 = w(x19, 276, 101) in
  let x21 = w(x20, 277, 120) in
  let x22 = w(x21, 278, 46) in
  let x23 = w(x22, 279, 116) in
  let x24 = w(x23, 280, 115) in
  let x25 = w(x24, 281, 120) in
  let x26 = w(x25, 282, 13) in
  let x27 = w(x26, 283, 10) in
  let x28 = w(x27, 284, 109) in
  let x29 = w(x28, 285, 111) in
  let x30 = w(x29, 286, 100) in
  let x31 = w(x30, 287, 101) in
  let x32 = w(x31, 288, 58) in
  let x33 = w(x32, 289, 32) in
  let x34 = w(x33, 290, 112) in
  let x35 = w(x34, 291, 114) in
  let x36 = w(x35, 292, 111) in
  let x37 = w(x36, 293, 100) in
  let x38 = w(x37, 294, 117) in
  let x39 = w(x38, 295, 99) in
  let x40 = w(x39, 296, 116) in
  let x41 = w(x40, 297, 105) in
  let x42 = w(x41, 298, 111) in
  let x43 = w(x42, 299, 110) in
  let x44 = w(x43, 300, 13) in
  let x45 = w(x44, 301, 10) in
  x45;
fn load_c4(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 112) in
  let x9 = w(x8, 265, 112) in
  let x10 = w(x9, 266, 47) in
  let x11 = w(x10, 267, 112) in
  let x12 = w(x11, 268, 97) in
  let x13 = w(x12, 269, 103) in
  let x14 = w(x13, 270, 101) in
  let x15 = w(x14, 271, 115) in
  let x16 = w(x15, 272, 47) in
  let x17 = w(x16, 273, 105) in
  let x18 = w(x17, 274, 110) in
  let x19 = w(x18, 275, 100) in
  let x20 = w(x19, 276, 101) in
  let x21 = w(x20, 277, 120) in
  let x22 = w(x21, 278, 46) in
  let x23 = w(x22, 279, 116) in
  let x24 = w(x23, 280, 115) in
  let x25 = w(x24, 281, 120) in
  let x26 = w(x25, 282, 10) in
  let x27 = w(x26, 283, 109) in
  let x28 = w(x27, 284, 111) in
  let x29 = w(x28, 285, 100) in
  let x30 = w(x29, 286, 101) in
  let x31 = w(x30, 287, 58) in
  let x32 = w(x31, 288, 32) in
  let x33 = w(x32, 289, 100) in
  let x34 = w(x33, 290, 101) in
  let x35 = w(x34, 291, 118) in
  let x36 = w(x35, 292, 101) in
  let x37 = w(x36, 293, 108) in
  let x38 = w(x37, 294, 111) in
  let x39 = w(x38, 295, 112) in
  let x40 = w(x39, 296, 109) in
  let x41 = w(x40, 297, 101) in
  let x42 = w(x41, 298, 110) in
  let x43 = w(x42, 299, 116) in
  let x44 = w(x43, 300, 10) in
  let x45 = w(x44, 301, 116) in
  let x46 = w(x45, 302, 97) in
  let x47 = w(x46, 303, 114) in
  let x48 = w(x47, 304, 103) in
  let x49 = w(x48, 305, 101) in
  let x50 = w(x49, 306, 116) in
  let x51 = w(x50, 307, 58) in
  let x52 = w(x51, 308, 32) in
  let x53 = w(x52, 309, 115) in
  let x54 = w(x53, 310, 101) in
  let x55 = w(x54, 311, 114) in
  let x56 = w(x55, 312, 118) in
  let x57 = w(x56, 313, 101) in
  let x58 = w(x57, 314, 114) in
  let x59 = w(x58, 315, 10) in
  x59;
fn load_c5(s:ints) -> ints =
  let x0 = w(s, 256, 109) in
  let x1 = w(x0, 257, 105) in
  let x2 = w(x1, 258, 110) in
  let x3 = w(x2, 259, 105) in
  let x4 = w(x3, 260, 102) in
  let x5 = w(x4, 261, 121) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 116) in
  let x9 = w(x8, 265, 114) in
  let x10 = w(x9, 266, 117) in
  let x11 = w(x10, 267, 101) in
  let x12 = w(x11, 268, 10) in
  let x13 = w(x12, 269, 115) in
  let x14 = w(x13, 270, 111) in
  let x15 = w(x14, 271, 117) in
  let x16 = w(x15, 272, 114) in
  let x17 = w(x16, 273, 99) in
  let x18 = w(x17, 274, 101) in
  let x19 = w(x18, 275, 109) in
  let x20 = w(x19, 276, 97) in
  let x21 = w(x20, 277, 112) in
  let x22 = w(x21, 278, 58) in
  let x23 = w(x22, 279, 32) in
  let x24 = w(x23, 280, 116) in
  let x25 = w(x24, 281, 114) in
  let x26 = w(x25, 282, 117) in
  let x27 = w(x26, 283, 101) in
  let x28 = w(x27, 284, 10) in
  x28;
fn load_c6(s:ints) -> ints =
  let x0 = w(s, 256, 112) in
  let x1 = w(x0, 257, 108) in
  let x2 = w(x1, 258, 117) in
  let x3 = w(x2, 259, 103) in
  let x4 = w(x3, 260, 105) in
  let x5 = w(x4, 261, 110) in
  let x6 = w(x5, 262, 115) in
  let x7 = w(x6, 263, 58) in
  let x8 = w(x7, 264, 32) in
  let x9 = w(x8, 265, 98) in
  let x10 = w(x9, 266, 108) in
  let x11 = w(x10, 267, 105) in
  let x12 = w(x11, 268, 116) in
  let x13 = w(x12, 269, 122) in
  let x14 = w(x13, 270, 10) in
  x14;
fn load_c7(s:ints) -> ints =
  let x0 = w(s, 256, 100) in
  let x1 = w(x0, 257, 101) in
  let x2 = w(x1, 258, 102) in
  let x3 = w(x2, 259, 105) in
  let x4 = w(x3, 260, 110) in
  let x5 = w(x4, 261, 101) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 100) in
  let x9 = w(x8, 265, 101) in
  let x10 = w(x9, 266, 118) in
  let x11 = w(x10, 267, 10) in
  let x12 = w(x11, 268, 101) in
  let x13 = w(x12, 269, 120) in
  let x14 = w(x13, 270, 116) in
  let x15 = w(x14, 271, 101) in
  let x16 = w(x15, 272, 114) in
  let x17 = w(x16, 273, 110) in
  let x18 = w(x17, 274, 97) in
  let x19 = w(x18, 275, 108) in
  let x20 = w(x19, 276, 58) in
  let x21 = w(x20, 277, 32) in
  let x22 = w(x21, 278, 112) in
  let x23 = w(x22, 279, 114) in
  let x24 = w(x23, 280, 105) in
  let x25 = w(x24, 281, 115) in
  let x26 = w(x25, 282, 109) in
  let x27 = w(x26, 283, 97) in
  let x28 = w(x27, 284, 10) in
  x28;
fn load_c8(s:ints) -> ints =
  let x0 = w(s, 256, 102) in
  let x1 = w(x0, 257, 111) in
  let x2 = w(x1, 258, 114) in
  let x3 = w(x2, 259, 109) in
  let x4 = w(x3, 260, 97) in
  let x5 = w(x4, 261, 116) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 101) in
  let x9 = w(x8, 265, 115) in
  let x10 = w(x9, 266, 109) in
  let x11 = w(x10, 267, 10) in
  let x12 = w(x11, 268, 111) in
  let x13 = w(x12, 269, 117) in
  let x14 = w(x13, 270, 116) in
  let x15 = w(x14, 271, 100) in
  let x16 = w(x15, 272, 105) in
  let x17 = w(x16, 273, 114) in
  let x18 = w(x17, 274, 58) in
  let x19 = w(x18, 275, 32) in
  let x20 = w(x19, 276, 46) in
  let x21 = w(x20, 277, 98) in
  let x22 = w(x21, 278, 108) in
  let x23 = w(x22, 279, 105) in
  let x24 = w(x23, 280, 116) in
  let x25 = w(x24, 281, 122) in
  let x26 = w(x25, 282, 10) in
  x26;
fn load_c9(s:ints) -> ints =
  let x0 = w(s, 256, 116) in
  let x1 = w(x0, 257, 115) in
  let x2 = w(x1, 258, 99) in
  let x3 = w(x2, 259, 111) in
  let x4 = w(x3, 260, 110) in
  let x5 = w(x4, 261, 102) in
  let x6 = w(x5, 262, 105) in
  let x7 = w(x6, 263, 103) in
  let x8 = w(x7, 264, 58) in
  let x9 = w(x8, 265, 32) in
  let x10 = w(x9, 266, 116) in
  let x11 = w(x10, 267, 115) in
  let x12 = w(x11, 268, 99) in
  let x13 = w(x12, 269, 111) in
  let x14 = w(x13, 270, 110) in
  let x15 = w(x14, 271, 102) in
  let x16 = w(x15, 272, 105) in
  let x17 = w(x16, 273, 103) in
  let x18 = w(x17, 274, 46) in
  let x19 = w(x18, 275, 106) in
  let x20 = w(x19, 276, 115) in
  let x21 = w(x20, 277, 111) in
  let x22 = w(x21, 278, 110) in
  let x23 = w(x22, 279, 10) in
  let x24 = w(x23, 280, 98) in
  let x25 = w(x24, 281, 108) in
  let x26 = w(x25, 282, 105) in
  let x27 = w(x26, 283, 116) in
  let x28 = w(x27, 284, 122) in
  let x29 = w(x28, 285, 58) in
  let x30 = w(x29, 286, 32) in
  let x31 = w(x30, 287, 116) in
  let x32 = w(x31, 288, 114) in
  let x33 = w(x32, 289, 117) in
  let x34 = w(x33, 290, 101) in
  let x35 = w(x34, 291, 10) in
  x35;
fn load_c10(s:ints) -> ints =
  let x0 = w(s, 256, 32) in
  let x1 = w(x0, 257, 32) in
  let x2 = w(x1, 258, 35) in
  let x3 = w(x2, 259, 32) in
  let x4 = w(x3, 260, 105) in
  let x5 = w(x4, 261, 110) in
  let x6 = w(x5, 262, 100) in
  let x7 = w(x6, 263, 101) in
  let x8 = w(x7, 264, 110) in
  let x9 = w(x8, 265, 116) in
  let x10 = w(x9, 266, 101) in
  let x11 = w(x10, 267, 100) in
  let x12 = w(x11, 268, 32) in
  let x13 = w(x12, 269, 99) in
  let x14 = w(x13, 270, 111) in
  let x15 = w(x14, 271, 109) in
  let x16 = w(x15, 272, 109) in
  let x17 = w(x16, 273, 101) in
  let x18 = w(x17, 274, 110) in
  let x19 = w(x18, 275, 116) in
  let x20 = w(x19, 276, 10) in
  let x21 = w(x20, 277, 101) in
  let x22 = w(x21, 278, 110) in
  let x23 = w(x22, 279, 116) in
  let x24 = w(x23, 280, 114) in
  let x25 = w(x24, 281, 121) in
  let x26 = w(x25, 282, 58) in
  let x27 = w(x26, 283, 32) in
  let x28 = w(x27, 284, 112) in
  let x29 = w(x28, 285, 97) in
  let x30 = w(x29, 286, 103) in
  let x31 = w(x30, 287, 101) in
  let x32 = w(x31, 288, 115) in
  let x33 = w(x32, 289, 47) in
  let x34 = w(x33, 290, 105) in
  let x35 = w(x34, 291, 110) in
  let x36 = w(x35, 292, 100) in
  let x37 = w(x36, 293, 101) in
  let x38 = w(x37, 294, 120) in
  let x39 = w(x38, 295, 46) in
  let x40 = w(x39, 296, 116) in
  let x41 = w(x40, 297, 115) in
  let x42 = w(x41, 298, 120) in
  let x43 = w(x42, 299, 10) in
  x43;
fn load_c11(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 98) in
  let x8 = w(x7, 264, 108) in
  let x9 = w(x8, 265, 105) in
  let x10 = w(x9, 266, 116) in
  let x11 = w(x10, 267, 122) in
  let x12 = w(x11, 268, 46) in
  let x13 = w(x12, 269, 99) in
  let x14 = w(x13, 270, 111) in
  let x15 = w(x14, 271, 110) in
  let x16 = w(x15, 272, 102) in
  let x17 = w(x16, 273, 105) in
  let x18 = w(x17, 274, 103) in
  let x19 = w(x18, 275, 46) in
  let x20 = w(x19, 276, 116) in
  let x21 = w(x20, 277, 115) in
  let x22 = w(x21, 278, 32) in
  let x23 = w(x22, 279, 35) in
  let x24 = w(x23, 280, 32) in
  let x25 = w(x24, 281, 116) in
  let x26 = w(x25, 282, 114) in
  let x27 = w(x26, 283, 97) in
  let x28 = w(x27, 284, 105) in
  let x29 = w(x28, 285, 108) in
  let x30 = w(x29, 286, 105) in
  let x31 = w(x30, 287, 110) in
  let x32 = w(x31, 288, 103) in
  let x33 = w(x32, 289, 32) in
  let x34 = w(x33, 290, 99) in
  let x35 = w(x34, 291, 111) in
  let x36 = w(x35, 292, 109) in
  let x37 = w(x36, 293, 109) in
  let x38 = w(x37, 294, 101) in
  let x39 = w(x38, 295, 110) in
  let x40 = w(x39, 296, 116) in
  let x41 = w(x40, 297, 10) in
  x41;
fn load_c12(s:ints) -> ints =
  let x0 = w(s, 256, 109) in
  let x1 = w(x0, 257, 111) in
  let x2 = w(x1, 258, 100) in
  let x3 = w(x2, 259, 101) in
  let x4 = w(x3, 260, 58) in
  let x5 = w(x4, 261, 32) in
  let x6 = w(x5, 262, 112) in
  let x7 = w(x6, 263, 114) in
  let x8 = w(x7, 264, 111) in
  let x9 = w(x8, 265, 100) in
  let x10 = w(x9, 266, 10) in
  let x11 = w(x10, 267, 35) in
  let x12 = w(x11, 268, 32) in
  let x13 = w(x12, 269, 109) in
  let x14 = w(x13, 270, 105) in
  let x15 = w(x14, 271, 100) in
  let x16 = w(x15, 272, 100) in
  let x17 = w(x16, 273, 108) in
  let x18 = w(x17, 274, 101) in
  let x19 = w(x18, 275, 10) in
  let x20 = w(x19, 276, 116) in
  let x21 = w(x20, 277, 97) in
  let x22 = w(x21, 278, 114) in
  let x23 = w(x22, 279, 103) in
  let x24 = w(x23, 280, 101) in
  let x25 = w(x24, 281, 116) in
  let x26 = w(x25, 282, 58) in
  let x27 = w(x26, 283, 32) in
  let x28 = w(x27, 284, 110) in
  let x29 = w(x28, 285, 111) in
  let x30 = w(x29, 286, 100) in
  let x31 = w(x30, 287, 101) in
  let x32 = w(x31, 288, 50) in
  let x33 = w(x32, 289, 48) in
  let x34 = w(x33, 290, 10) in
  x34;
fn load_c13(s:ints) -> ints =
  let x0 = w(s, 256, 109) in
  let x1 = w(x0, 257, 105) in
  let x2 = w(x1, 258, 110) in
  let x3 = w(x2, 259, 105) in
  let x4 = w(x3, 260, 102) in
  let x5 = w(x4, 261, 121) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 102) in
  let x9 = w(x8, 265, 97) in
  let x10 = w(x9, 266, 108) in
  let x11 = w(x10, 267, 115) in
  let x12 = w(x11, 268, 101) in
  let x13 = w(x12, 269, 10) in
  x13;
fn load_c14(s:ints) -> ints =
  let x0 = w(s, 256, 115) in
  let x1 = w(x0, 257, 111) in
  let x2 = w(x1, 258, 117) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 99) in
  let x5 = w(x4, 261, 101) in
  let x6 = w(x5, 262, 109) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 112) in
  let x9 = w(x8, 265, 58) in
  let x10 = w(x9, 266, 32) in
  let x11 = w(x10, 267, 105) in
  let x12 = w(x11, 268, 110) in
  let x13 = w(x12, 269, 108) in
  let x14 = w(x13, 270, 105) in
  let x15 = w(x14, 271, 110) in
  let x16 = w(x15, 272, 101) in
  let x17 = w(x16, 273, 10) in
  x17;
fn load_c15(s:ints) -> ints =
  let x0 = w(s, 256, 112) in
  let x1 = w(x0, 257, 108) in
  let x2 = w(x1, 258, 117) in
  let x3 = w(x2, 259, 103) in
  let x4 = w(x3, 260, 105) in
  let x5 = w(x4, 261, 110) in
  let x6 = w(x5, 262, 115) in
  let x7 = w(x6, 263, 58) in
  let x8 = w(x7, 264, 32) in
  let x9 = w(x8, 265, 97) in
  let x10 = w(x9, 266, 117) in
  let x11 = w(x10, 267, 116) in
  let x12 = w(x11, 268, 104) in
  let x13 = w(x12, 269, 10) in
  x13;
fn load_c16(s:ints) -> ints =
  let x0 = w(s, 256, 100) in
  let x1 = w(x0, 257, 101) in
  let x2 = w(x1, 258, 102) in
  let x3 = w(x2, 259, 105) in
  let x4 = w(x3, 260, 110) in
  let x5 = w(x4, 261, 101) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 112) in
  let x9 = w(x8, 265, 114) in
  let x10 = w(x9, 266, 111) in
  let x11 = w(x10, 267, 100) in
  let x12 = w(x11, 268, 10) in
  x12;
fn load_c17(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 120) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 101) in
  let x4 = w(x3, 260, 114) in
  let x5 = w(x4, 261, 110) in
  let x6 = w(x5, 262, 97) in
  let x7 = w(x6, 263, 108) in
  let x8 = w(x7, 264, 58) in
  let x9 = w(x8, 265, 32) in
  let x10 = w(x9, 266, 115) in
  let x11 = w(x10, 267, 117) in
  let x12 = w(x11, 268, 112) in
  let x13 = w(x12, 269, 101) in
  let x14 = w(x13, 270, 114) in
  let x15 = w(x14, 271, 106) in
  let x16 = w(x15, 272, 115) in
  let x17 = w(x16, 273, 111) in
  let x18 = w(x17, 274, 110) in
  let x19 = w(x18, 275, 10) in
  x19;
fn load_c18(s:ints) -> ints =
  let x0 = w(s, 256, 102) in
  let x1 = w(x0, 257, 111) in
  let x2 = w(x1, 258, 114) in
  let x3 = w(x2, 259, 109) in
  let x4 = w(x3, 260, 97) in
  let x5 = w(x4, 261, 116) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 99) in
  let x9 = w(x8, 265, 106) in
  let x10 = w(x9, 266, 115) in
  let x11 = w(x10, 267, 10) in
  let x12 = w(x11, 268, 111) in
  let x13 = w(x12, 269, 117) in
  let x14 = w(x13, 270, 116) in
  let x15 = w(x14, 271, 100) in
  let x16 = w(x15, 272, 105) in
  let x17 = w(x16, 273, 114) in
  let x18 = w(x17, 274, 58) in
  let x19 = w(x18, 275, 32) in
  let x20 = w(x19, 276, 98) in
  let x21 = w(x20, 277, 117) in
  let x22 = w(x21, 278, 105) in
  let x23 = w(x22, 279, 108) in
  let x24 = w(x23, 280, 100) in
  let x25 = w(x24, 281, 10) in
  let x26 = w(x25, 282, 116) in
  let x27 = w(x26, 283, 97) in
  let x28 = w(x27, 284, 114) in
  let x29 = w(x28, 285, 103) in
  let x30 = w(x29, 286, 101) in
  let x31 = w(x30, 287, 116) in
  let x32 = w(x31, 288, 58) in
  let x33 = w(x32, 289, 32) in
  let x34 = w(x33, 290, 98) in
  let x35 = w(x34, 291, 114) in
  let x36 = w(x35, 292, 111) in
  let x37 = w(x36, 293, 119) in
  let x38 = w(x37, 294, 115) in
  let x39 = w(x38, 295, 101) in
  let x40 = w(x39, 296, 114) in
  let x41 = w(x40, 297, 10) in
  x41;
fn load_c19(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 112) in
  let x9 = w(x8, 265, 112) in
  let x10 = w(x9, 266, 47) in
  let x11 = w(x10, 267, 112) in
  let x12 = w(x11, 268, 97) in
  let x13 = w(x12, 269, 103) in
  let x14 = w(x13, 270, 101) in
  let x15 = w(x14, 271, 115) in
  let x16 = w(x15, 272, 47) in
  let x17 = w(x16, 273, 105) in
  let x18 = w(x17, 274, 110) in
  let x19 = w(x18, 275, 100) in
  let x20 = w(x19, 276, 101) in
  let x21 = w(x20, 277, 120) in
  let x22 = w(x21, 278, 46) in
  let x23 = w(x22, 279, 116) in
  let x24 = w(x23, 280, 115) in
  let x25 = w(x24, 281, 120) in
  let x26 = w(x25, 282, 10) in
  let x27 = w(x26, 283, 109) in
  let x28 = w(x27, 284, 111) in
  let x29 = w(x28, 285, 100) in
  let x30 = w(x29, 286, 101) in
  let x31 = w(x30, 287, 58) in
  let x32 = w(x31, 288, 32) in
  let x33 = w(x32, 289, 112) in
  let x34 = w(x33, 290, 114) in
  let x35 = w(x34, 291, 111) in
  let x36 = w(x35, 292, 100) in
  let x37 = w(x36, 293, 117) in
  let x38 = w(x37, 294, 99) in
  let x39 = w(x38, 295, 116) in
  let x40 = w(x39, 296, 105) in
  let x41 = w(x40, 297, 111) in
  let x42 = w(x41, 298, 110) in
  let x43 = w(x42, 299, 10) in
  let x44 = w(x43, 300, 116) in
  let x45 = w(x44, 301, 97) in
  let x46 = w(x45, 302, 114) in
  let x47 = w(x46, 303, 103) in
  let x48 = w(x47, 304, 101) in
  let x49 = w(x48, 305, 116) in
  let x50 = w(x49, 306, 58) in
  let x51 = w(x50, 307, 32) in
  let x52 = w(x51, 308, 115) in
  let x53 = w(x52, 309, 101) in
  let x54 = w(x53, 310, 114) in
  let x55 = w(x54, 311, 118) in
  let x56 = w(x55, 312, 101) in
  let x57 = w(x56, 313, 114) in
  let x58 = w(x57, 314, 10) in
  let x59 = w(x58, 315, 109) in
  let x60 = w(x59, 316, 105) in
  let x61 = w(x60, 317, 110) in
  let x62 = w(x61, 318, 105) in
  let x63 = w(x62, 319, 102) in
  let x64 = w(x63, 320, 121) in
  let x65 = w(x64, 321, 58) in
  let x66 = w(x65, 322, 32) in
  let x67 = w(x66, 323, 116) in
  let x68 = w(x67, 324, 114) in
  let x69 = w(x68, 325, 117) in
  let x70 = w(x69, 326, 101) in
  let x71 = w(x70, 327, 10) in
  let x72 = w(x71, 328, 115) in
  let x73 = w(x72, 329, 111) in
  let x74 = w(x73, 330, 117) in
  let x75 = w(x74, 331, 114) in
  let x76 = w(x75, 332, 99) in
  let x77 = w(x76, 333, 101) in
  let x78 = w(x77, 334, 109) in
  let x79 = w(x78, 335, 97) in
  let x80 = w(x79, 336, 112) in
  let x81 = w(x80, 337, 58) in
  let x82 = w(x81, 338, 32) in
  let x83 = w(x82, 339, 102) in
  let x84 = w(x83, 340, 97) in
  let x85 = w(x84, 341, 108) in
  let x86 = w(x85, 342, 115) in
  let x87 = w(x86, 343, 101) in
  let x88 = w(x87, 344, 10) in
  let x89 = w(x88, 345, 112) in
  let x90 = w(x89, 346, 108) in
  let x91 = w(x90, 347, 117) in
  let x92 = w(x91, 348, 103) in
  let x93 = w(x92, 349, 105) in
  let x94 = w(x93, 350, 110) in
  let x95 = w(x94, 351, 115) in
  let x96 = w(x95, 352, 58) in
  let x97 = w(x96, 353, 32) in
  let x98 = w(x97, 354, 98) in
  let x99 = w(x98, 355, 108) in
  let x100 = w(x99, 356, 105) in
  let x101 = w(x100, 357, 116) in
  let x102 = w(x101, 358, 122) in
  let x103 = w(x102, 359, 10) in
  let x104 = w(x103, 360, 100) in
  let x105 = w(x104, 361, 101) in
  let x106 = w(x105, 362, 102) in
  let x107 = w(x106, 363, 105) in
  let x108 = w(x107, 364, 110) in
  let x109 = w(x108, 365, 101) in
  let x110 = w(x109, 366, 58) in
  let x111 = w(x110, 367, 32) in
  let x112 = w(x111, 368, 111) in
  let x113 = w(x112, 369, 107) in
  let x114 = w(x113, 370, 10) in
  let x115 = w(x114, 371, 101) in
  let x116 = w(x115, 372, 120) in
  let x117 = w(x116, 373, 116) in
  let x118 = w(x117, 374, 101) in
  let x119 = w(x118, 375, 114) in
  let x120 = w(x119, 376, 110) in
  let x121 = w(x120, 377, 97) in
  let x122 = w(x121, 378, 108) in
  let x123 = w(x122, 379, 58) in
  let x124 = w(x123, 380, 32) in
  let x125 = w(x124, 381, 110) in
  let x126 = w(x125, 382, 111) in
  let x127 = w(x126, 383, 110) in
  let x128 = w(x127, 384, 101) in
  let x129 = w(x128, 385, 10) in
  let x130 = w(x129, 386, 102) in
  let x131 = w(x130, 387, 111) in
  let x132 = w(x131, 388, 114) in
  let x133 = w(x132, 389, 109) in
  let x134 = w(x133, 390, 97) in
  let x135 = w(x134, 391, 116) in
  let x136 = w(x135, 392, 58) in
  let x137 = w(x136, 393, 32) in
  let x138 = w(x137, 394, 101) in
  let x139 = w(x138, 395, 115) in
  let x140 = w(x139, 396, 109) in
  let x141 = w(x140, 397, 10) in
  let x142 = w(x141, 398, 111) in
  let x143 = w(x142, 399, 117) in
  let x144 = w(x143, 400, 116) in
  let x145 = w(x144, 401, 100) in
  let x146 = w(x145, 402, 105) in
  let x147 = w(x146, 403, 114) in
  let x148 = w(x147, 404, 58) in
  let x149 = w(x148, 405, 32) in
  let x150 = w(x149, 406, 46) in
  let x151 = w(x150, 407, 98) in
  let x152 = w(x151, 408, 108) in
  let x153 = w(x152, 409, 105) in
  let x154 = w(x153, 410, 116) in
  let x155 = w(x154, 411, 122) in
  let x156 = w(x155, 412, 10) in
  let x157 = w(x156, 413, 116) in
  let x158 = w(x157, 414, 115) in
  let x159 = w(x158, 415, 99) in
  let x160 = w(x159, 416, 111) in
  let x161 = w(x160, 417, 110) in
  let x162 = w(x161, 418, 102) in
  let x163 = w(x162, 419, 105) in
  let x164 = w(x163, 420, 103) in
  let x165 = w(x164, 421, 58) in
  let x166 = w(x165, 422, 32) in
  let x167 = w(x166, 423, 116) in
  let x168 = w(x167, 424, 115) in
  let x169 = w(x168, 425, 99) in
  let x170 = w(x169, 426, 111) in
  let x171 = w(x170, 427, 110) in
  let x172 = w(x171, 428, 102) in
  let x173 = w(x172, 429, 105) in
  let x174 = w(x173, 430, 103) in
  let x175 = w(x174, 431, 46) in
  let x176 = w(x175, 432, 106) in
  let x177 = w(x176, 433, 115) in
  let x178 = w(x177, 434, 111) in
  let x179 = w(x178, 435, 110) in
  let x180 = w(x179, 436, 10) in
  let x181 = w(x180, 437, 98) in
  let x182 = w(x181, 438, 108) in
  let x183 = w(x182, 439, 105) in
  let x184 = w(x183, 440, 116) in
  let x185 = w(x184, 441, 122) in
  let x186 = w(x185, 442, 58) in
  let x187 = w(x186, 443, 32) in
  let x188 = w(x187, 444, 116) in
  let x189 = w(x188, 445, 114) in
  let x190 = w(x189, 446, 117) in
  let x191 = w(x190, 447, 101) in
  let x192 = w(x191, 448, 10) in
  x192;
fn load_c20(s:ints) -> ints =
  let x0 = w(s, 256, 117) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 107) in
  let x3 = w(x2, 259, 110) in
  let x4 = w(x3, 260, 111) in
  let x5 = w(x4, 261, 119) in
  let x6 = w(x5, 262, 110) in
  let x7 = w(x6, 263, 58) in
  let x8 = w(x7, 264, 32) in
  let x9 = w(x8, 265, 118) in
  let x10 = w(x9, 266, 97) in
  let x11 = w(x10, 267, 108) in
  let x12 = w(x11, 268, 117) in
  let x13 = w(x12, 269, 101) in
  let x14 = w(x13, 270, 10) in
  x14;
fn load_c21(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 10) in
  let x9 = w(x8, 265, 101) in
  let x10 = w(x9, 266, 110) in
  let x11 = w(x10, 267, 116) in
  let x12 = w(x11, 268, 114) in
  let x13 = w(x12, 269, 121) in
  let x14 = w(x13, 270, 58) in
  let x15 = w(x14, 271, 32) in
  let x16 = w(x15, 272, 98) in
  let x17 = w(x16, 273, 10) in
  x17;
fn load_c22(s:ints) -> ints =
  let x0 = w(s, 256, 109) in
  let x1 = w(x0, 257, 111) in
  let x2 = w(x1, 258, 100) in
  let x3 = w(x2, 259, 101) in
  let x4 = w(x3, 260, 58) in
  let x5 = w(x4, 261, 32) in
  let x6 = w(x5, 262, 97) in
  let x7 = w(x6, 263, 10) in
  let x8 = w(x7, 264, 109) in
  let x9 = w(x8, 265, 111) in
  let x10 = w(x9, 266, 100) in
  let x11 = w(x10, 267, 101) in
  let x12 = w(x11, 268, 58) in
  let x13 = w(x12, 269, 32) in
  let x14 = w(x13, 270, 98) in
  let x15 = w(x14, 271, 10) in
  x15;
fn load_c23(s:ints) -> ints =
  let x0 = w(s, 256, 116) in
  let x1 = w(x0, 257, 97) in
  let x2 = w(x1, 258, 114) in
  let x3 = w(x2, 259, 103) in
  let x4 = w(x3, 260, 101) in
  let x5 = w(x4, 261, 116) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 97) in
  let x9 = w(x8, 265, 10) in
  let x10 = w(x9, 266, 116) in
  let x11 = w(x10, 267, 97) in
  let x12 = w(x11, 268, 114) in
  let x13 = w(x12, 269, 103) in
  let x14 = w(x13, 270, 101) in
  let x15 = w(x14, 271, 116) in
  let x16 = w(x15, 272, 58) in
  let x17 = w(x16, 273, 32) in
  let x18 = w(x17, 274, 98) in
  let x19 = w(x18, 275, 10) in
  x19;
fn load_c24(s:ints) -> ints =
  let x0 = w(s, 256, 109) in
  let x1 = w(x0, 257, 105) in
  let x2 = w(x1, 258, 110) in
  let x3 = w(x2, 259, 105) in
  let x4 = w(x3, 260, 102) in
  let x5 = w(x4, 261, 121) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 116) in
  let x9 = w(x8, 265, 114) in
  let x10 = w(x9, 266, 117) in
  let x11 = w(x10, 267, 101) in
  let x12 = w(x11, 268, 10) in
  let x13 = w(x12, 269, 109) in
  let x14 = w(x13, 270, 105) in
  let x15 = w(x14, 271, 110) in
  let x16 = w(x15, 272, 105) in
  let x17 = w(x16, 273, 102) in
  let x18 = w(x17, 274, 121) in
  let x19 = w(x18, 275, 58) in
  let x20 = w(x19, 276, 32) in
  let x21 = w(x20, 277, 102) in
  let x22 = w(x21, 278, 97) in
  let x23 = w(x22, 279, 108) in
  let x24 = w(x23, 280, 115) in
  let x25 = w(x24, 281, 101) in
  let x26 = w(x25, 282, 10) in
  x26;
fn load_c25(s:ints) -> ints =
  let x0 = w(s, 256, 115) in
  let x1 = w(x0, 257, 111) in
  let x2 = w(x1, 258, 117) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 99) in
  let x5 = w(x4, 261, 101) in
  let x6 = w(x5, 262, 109) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 112) in
  let x9 = w(x8, 265, 58) in
  let x10 = w(x9, 266, 32) in
  let x11 = w(x10, 267, 116) in
  let x12 = w(x11, 268, 114) in
  let x13 = w(x12, 269, 117) in
  let x14 = w(x13, 270, 101) in
  let x15 = w(x14, 271, 10) in
  let x16 = w(x15, 272, 115) in
  let x17 = w(x16, 273, 111) in
  let x18 = w(x17, 274, 117) in
  let x19 = w(x18, 275, 114) in
  let x20 = w(x19, 276, 99) in
  let x21 = w(x20, 277, 101) in
  let x22 = w(x21, 278, 109) in
  let x23 = w(x22, 279, 97) in
  let x24 = w(x23, 280, 112) in
  let x25 = w(x24, 281, 58) in
  let x26 = w(x25, 282, 32) in
  let x27 = w(x26, 283, 102) in
  let x28 = w(x27, 284, 97) in
  let x29 = w(x28, 285, 108) in
  let x30 = w(x29, 286, 115) in
  let x31 = w(x30, 287, 101) in
  let x32 = w(x31, 288, 10) in
  x32;
fn load_c26(s:ints) -> ints =
  let x0 = w(s, 256, 112) in
  let x1 = w(x0, 257, 108) in
  let x2 = w(x1, 258, 117) in
  let x3 = w(x2, 259, 103) in
  let x4 = w(x3, 260, 105) in
  let x5 = w(x4, 261, 110) in
  let x6 = w(x5, 262, 115) in
  let x7 = w(x6, 263, 58) in
  let x8 = w(x7, 264, 32) in
  let x9 = w(x8, 265, 97) in
  let x10 = w(x9, 266, 10) in
  let x11 = w(x10, 267, 112) in
  let x12 = w(x11, 268, 108) in
  let x13 = w(x12, 269, 117) in
  let x14 = w(x13, 270, 103) in
  let x15 = w(x14, 271, 105) in
  let x16 = w(x15, 272, 110) in
  let x17 = w(x16, 273, 115) in
  let x18 = w(x17, 274, 58) in
  let x19 = w(x18, 275, 32) in
  let x20 = w(x19, 276, 98) in
  let x21 = w(x20, 277, 10) in
  x21;
fn load_c27(s:ints) -> ints =
  let x0 = w(s, 256, 100) in
  let x1 = w(x0, 257, 101) in
  let x2 = w(x1, 258, 102) in
  let x3 = w(x2, 259, 105) in
  let x4 = w(x3, 260, 110) in
  let x5 = w(x4, 261, 101) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 97) in
  let x9 = w(x8, 265, 10) in
  let x10 = w(x9, 266, 100) in
  let x11 = w(x10, 267, 101) in
  let x12 = w(x11, 268, 102) in
  let x13 = w(x12, 269, 105) in
  let x14 = w(x13, 270, 110) in
  let x15 = w(x14, 271, 101) in
  let x16 = w(x15, 272, 58) in
  let x17 = w(x16, 273, 32) in
  let x18 = w(x17, 274, 98) in
  let x19 = w(x18, 275, 10) in
  x19;
fn load_c28(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 120) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 101) in
  let x4 = w(x3, 260, 114) in
  let x5 = w(x4, 261, 110) in
  let x6 = w(x5, 262, 97) in
  let x7 = w(x6, 263, 108) in
  let x8 = w(x7, 264, 58) in
  let x9 = w(x8, 265, 32) in
  let x10 = w(x9, 266, 97) in
  let x11 = w(x10, 267, 10) in
  let x12 = w(x11, 268, 101) in
  let x13 = w(x12, 269, 120) in
  let x14 = w(x13, 270, 116) in
  let x15 = w(x14, 271, 101) in
  let x16 = w(x15, 272, 114) in
  let x17 = w(x16, 273, 110) in
  let x18 = w(x17, 274, 97) in
  let x19 = w(x18, 275, 108) in
  let x20 = w(x19, 276, 58) in
  let x21 = w(x20, 277, 32) in
  let x22 = w(x21, 278, 98) in
  let x23 = w(x22, 279, 10) in
  x23;
fn load_c29(s:ints) -> ints =
  let x0 = w(s, 256, 102) in
  let x1 = w(x0, 257, 111) in
  let x2 = w(x1, 258, 114) in
  let x3 = w(x2, 259, 109) in
  let x4 = w(x3, 260, 97) in
  let x5 = w(x4, 261, 116) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 101) in
  let x9 = w(x8, 265, 115) in
  let x10 = w(x9, 266, 109) in
  let x11 = w(x10, 267, 10) in
  let x12 = w(x11, 268, 102) in
  let x13 = w(x12, 269, 111) in
  let x14 = w(x13, 270, 114) in
  let x15 = w(x14, 271, 109) in
  let x16 = w(x15, 272, 97) in
  let x17 = w(x16, 273, 116) in
  let x18 = w(x17, 274, 58) in
  let x19 = w(x18, 275, 32) in
  let x20 = w(x19, 276, 99) in
  let x21 = w(x20, 277, 106) in
  let x22 = w(x21, 278, 115) in
  let x23 = w(x22, 279, 10) in
  x23;
fn load_c30(s:ints) -> ints =
  let x0 = w(s, 256, 111) in
  let x1 = w(x0, 257, 117) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 100) in
  let x4 = w(x3, 260, 105) in
  let x5 = w(x4, 261, 114) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 46) in
  let x9 = w(x8, 265, 98) in
  let x10 = w(x9, 266, 108) in
  let x11 = w(x10, 267, 105) in
  let x12 = w(x11, 268, 116) in
  let x13 = w(x12, 269, 122) in
  let x14 = w(x13, 270, 10) in
  let x15 = w(x14, 271, 111) in
  let x16 = w(x15, 272, 117) in
  let x17 = w(x16, 273, 116) in
  let x18 = w(x17, 274, 100) in
  let x19 = w(x18, 275, 105) in
  let x20 = w(x19, 276, 114) in
  let x21 = w(x20, 277, 58) in
  let x22 = w(x21, 278, 32) in
  let x23 = w(x22, 279, 111) in
  let x24 = w(x23, 280, 117) in
  let x25 = w(x24, 281, 116) in
  let x26 = w(x25, 282, 10) in
  x26;
fn load_c31(s:ints) -> ints =
  let x0 = w(s, 256, 116) in
  let x1 = w(x0, 257, 115) in
  let x2 = w(x1, 258, 99) in
  let x3 = w(x2, 259, 111) in
  let x4 = w(x3, 260, 110) in
  let x5 = w(x4, 261, 102) in
  let x6 = w(x5, 262, 105) in
  let x7 = w(x6, 263, 103) in
  let x8 = w(x7, 264, 58) in
  let x9 = w(x8, 265, 32) in
  let x10 = w(x9, 266, 97) in
  let x11 = w(x10, 267, 10) in
  let x12 = w(x11, 268, 116) in
  let x13 = w(x12, 269, 115) in
  let x14 = w(x13, 270, 99) in
  let x15 = w(x14, 271, 111) in
  let x16 = w(x15, 272, 110) in
  let x17 = w(x16, 273, 102) in
  let x18 = w(x17, 274, 105) in
  let x19 = w(x18, 275, 103) in
  let x20 = w(x19, 276, 58) in
  let x21 = w(x20, 277, 32) in
  let x22 = w(x21, 278, 98) in
  let x23 = w(x22, 279, 10) in
  x23;
fn load_c32(s:ints) -> ints =
  let x0 = w(s, 256, 98) in
  let x1 = w(x0, 257, 108) in
  let x2 = w(x1, 258, 105) in
  let x3 = w(x2, 259, 116) in
  let x4 = w(x3, 260, 122) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 116) in
  let x8 = w(x7, 264, 114) in
  let x9 = w(x8, 265, 117) in
  let x10 = w(x9, 266, 101) in
  let x11 = w(x10, 267, 10) in
  let x12 = w(x11, 268, 98) in
  let x13 = w(x12, 269, 108) in
  let x14 = w(x13, 270, 105) in
  let x15 = w(x14, 271, 116) in
  let x16 = w(x15, 272, 122) in
  let x17 = w(x16, 273, 58) in
  let x18 = w(x17, 274, 32) in
  let x19 = w(x18, 275, 102) in
  let x20 = w(x19, 276, 97) in
  let x21 = w(x20, 277, 108) in
  let x22 = w(x21, 278, 115) in
  let x23 = w(x22, 279, 101) in
  let x24 = w(x23, 280, 10) in
  x24;
fn load_c33(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 9) in
  let x9 = w(x8, 265, 99) in
  let x10 = w(x9, 266, 111) in
  let x11 = w(x10, 267, 109) in
  let x12 = w(x11, 268, 109) in
  let x13 = w(x12, 269, 101) in
  let x14 = w(x13, 270, 110) in
  let x15 = w(x14, 271, 116) in
  let x16 = w(x15, 272, 10) in
  x16;
fn load_c34(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 9) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 10) in
  x8;
fn load_c35(s:ints) -> ints =
  let x0 = w(s, 256, 9) in
  let x1 = w(x0, 257, 101) in
  let x2 = w(x1, 258, 110) in
  let x3 = w(x2, 259, 116) in
  let x4 = w(x3, 260, 114) in
  let x5 = w(x4, 261, 121) in
  let x6 = w(x5, 262, 58) in
  let x7 = w(x6, 263, 32) in
  let x8 = w(x7, 264, 97) in
  let x9 = w(x8, 265, 10) in
  x9;
fn load_c36(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 13) in
  x8;
fn load_c37(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 13) in
  let x9 = w(x8, 265, 98) in
  let x10 = w(x9, 266, 10) in
  x10;
fn load_c38(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 1) in
  let x9 = w(x8, 265, 10) in
  x9;
fn load_c39(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 7) in
  let x9 = w(x8, 265, 10) in
  x9;
fn load_c40(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 8) in
  let x9 = w(x8, 265, 10) in
  x9;
fn load_c41(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 11) in
  let x9 = w(x8, 265, 10) in
  x9;
fn load_c42(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 12) in
  let x9 = w(x8, 265, 10) in
  x9;
fn load_c43(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 31) in
  let x9 = w(x8, 265, 10) in
  x9;
fn load_c44(s:ints) -> ints =
  let x0 = w(s, 256, 101) in
  let x1 = w(x0, 257, 110) in
  let x2 = w(x1, 258, 116) in
  let x3 = w(x2, 259, 114) in
  let x4 = w(x3, 260, 121) in
  let x5 = w(x4, 261, 58) in
  let x6 = w(x5, 262, 32) in
  let x7 = w(x6, 263, 97) in
  let x8 = w(x7, 264, 127) in
  let x9 = w(x8, 265, 10) in
  x9;
fn load_c45(s:ints) -> ints =
  let x0 = w(s, 256, 110) in
  let x1 = w(x0, 257, 111) in
  let x2 = w(x1, 258, 95) in
  let x3 = w(x2, 259, 99) in
  let x4 = w(x3, 260, 111) in
  let x5 = w(x4, 261, 108) in
  let x6 = w(x5, 262, 111) in
  let x7 = w(x6, 263, 110) in
  let x8 = w(x7, 264, 95) in
  let x9 = w(x8, 265, 104) in
  let x10 = w(x9, 266, 101) in
  let x11 = w(x10, 267, 114) in
  let x12 = w(x11, 268, 101) in
  let x13 = w(x12, 269, 10) in
  x13;
fn load_c46(s:ints) -> ints =
  let x0 = w(s, 256, 58) in
  let x1 = w(x0, 257, 32) in
  let x2 = w(x1, 258, 101) in
  let x3 = w(x2, 259, 109) in
  let x4 = w(x3, 260, 112) in
  let x5 = w(x4, 261, 116) in
  let x6 = w(x5, 262, 121) in
  let x7 = w(x6, 263, 95) in
  let x8 = w(x7, 264, 107) in
  let x9 = w(x8, 265, 101) in
  let x10 = w(x9, 266, 121) in
  let x11 = w(x10, 267, 10) in
  x11;
fn load_c47(s:ints) -> ints =
  let x0 = w(s, 256, 98) in
  let x1 = w(x0, 257, 108) in
  let x2 = w(x1, 258, 105) in
  let x3 = w(x2, 259, 116) in
  let x4 = w(x3, 260, 122) in
  let x5 = w(x4, 261, 65) in
  let x6 = w(x5, 262, 117) in
  let x7 = w(x6, 263, 116) in
  let x8 = w(x7, 264, 104) in
  let x9 = w(x8, 265, 58) in
  let x10 = w(x9, 266, 32) in
  let x11 = w(x10, 267, 116) in
  let x12 = w(x11, 268, 114) in
  let x13 = w(x12, 269, 117) in
  let x14 = w(x13, 270, 101) in
  let x15 = w(x14, 271, 10) in
  x15;

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in let r0 = run_case(l0, 0, 0, 1) in
  let l1 = load_c1(r0) in let r1 = run_case(l1, 1, 20, 1) in
  let l2 = load_c2(r1) in let r2 = run_case(l2, 2, 27, 1) in
  let l3 = load_c3(r2) in let r3 = run_case(l3, 3, 46, 1) in
  let l4 = load_c4(r3) in let r4 = run_case(l4, 4, 60, 1) in
  let l5 = load_c5(r4) in let r5 = run_case(l5, 5, 29, 1) in
  let l6 = load_c6(r5) in let r6 = run_case(l6, 6, 15, 1) in
  let l7 = load_c7(r6) in let r7 = run_case(l7, 7, 29, 1) in
  let l8 = load_c8(r7) in let r8 = run_case(l8, 8, 27, 1) in
  let l9 = load_c9(r8) in let r9 = run_case(l9, 9, 36, 1) in
  let l10 = load_c10(r9) in let r10 = run_case(l10, 10, 44, 1) in
  let l11 = load_c11(r10) in let r11 = run_case(l11, 11, 42, 1) in
  let l12 = load_c12(r11) in let r12 = run_case(l12, 12, 35, 1) in
  let l13 = load_c13(r12) in let r13 = run_case(l13, 13, 14, 1) in
  let l14 = load_c14(r13) in let r14 = run_case(l14, 14, 18, 1) in
  let l15 = load_c15(r14) in let r15 = run_case(l15, 15, 14, 1) in
  let l16 = load_c16(r15) in let r16 = run_case(l16, 16, 13, 1) in
  let l17 = load_c17(r16) in let r17 = run_case(l17, 17, 20, 1) in
  let l18 = load_c18(r17) in let r18 = run_case(l18, 18, 42, 1) in
  let l19 = load_c19(r18) in let r19 = run_case(l19, 19, 193, 1) in
  let l20 = load_c20(r19) in let r20 = run_case(l20, 20, 15, 0) in
  let l21 = load_c21(r20) in let r21 = run_case(l21, 21, 18, 0) in
  let l22 = load_c22(r21) in let r22 = run_case(l22, 22, 16, 0) in
  let l23 = load_c23(r22) in let r23 = run_case(l23, 23, 20, 0) in
  let l24 = load_c24(r23) in let r24 = run_case(l24, 24, 27, 0) in
  let l25 = load_c25(r24) in let r25 = run_case(l25, 25, 33, 0) in
  let l26 = load_c26(r25) in let r26 = run_case(l26, 26, 22, 0) in
  let l27 = load_c27(r26) in let r27 = run_case(l27, 27, 20, 0) in
  let l28 = load_c28(r27) in let r28 = run_case(l28, 28, 24, 0) in
  let l29 = load_c29(r28) in let r29 = run_case(l29, 29, 24, 0) in
  let l30 = load_c30(r29) in let r30 = run_case(l30, 30, 27, 0) in
  let l31 = load_c31(r30) in let r31 = run_case(l31, 31, 24, 0) in
  let l32 = load_c32(r31) in let r32 = run_case(l32, 32, 25, 0) in
  let l33 = load_c33(r32) in let r33 = run_case(l33, 33, 17, 0) in
  let l34 = load_c34(r33) in let r34 = run_case(l34, 34, 9, 0) in
  let l35 = load_c35(r34) in let r35 = run_case(l35, 35, 10, 0) in
  let l36 = load_c36(r35) in let r36 = run_case(l36, 36, 9, 0) in
  let l37 = load_c37(r36) in let r37 = run_case(l37, 37, 11, 0) in
  let l38 = load_c38(r37) in let r38 = run_case(l38, 38, 10, 0) in
  let l39 = load_c39(r38) in let r39 = run_case(l39, 39, 10, 0) in
  let l40 = load_c40(r39) in let r40 = run_case(l40, 40, 10, 0) in
  let l41 = load_c41(r40) in let r41 = run_case(l41, 41, 10, 0) in
  let l42 = load_c42(r41) in let r42 = run_case(l42, 42, 10, 0) in
  let l43 = load_c43(r42) in let r43 = run_case(l43, 43, 10, 0) in
  let l44 = load_c44(r43) in let r44 = run_case(l44, 44, 10, 0) in
  let l45 = load_c45(r44) in let r45 = run_case(l45, 45, 14, 0) in
  let l46 = load_c46(r45) in let r46 = run_case(l46, 46, 12, 0) in
  let l47 = load_c47(r46) in let r47 = run_case(l47, 47, 16, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0, 0) in
  let sc2 = w(sc1, 61, 48) in
  w(sc2, 62, 1112298586);
