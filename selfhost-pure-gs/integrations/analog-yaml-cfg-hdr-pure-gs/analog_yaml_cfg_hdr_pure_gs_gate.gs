// AnalogJS Angular Meta-Framework YAML Config Validator — Pure GS zero-libc ELF64
// Strict top-level YAML allowlist validator: # comments, LF/CRLF, tab & control-byte rejection,
// 12-bit duplicate top-level key mask via staged pending slot (572 -> 560).
// Allowlisted keys: ssr, static, prerender, vite, nitro, apiPrefix, content, routes, base, indexFile, sitemap, devtools

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn key_bit(kid:int) -> int =
  (kid == 0) ? 1 : (kid == 1) ? 2 : (kid == 2) ? 4 : (kid == 3) ? 8 :
  (kid == 4) ? 16 : (kid == 5) ? 32 : (kid == 6) ? 64 : (kid == 7) ? 128 :
  (kid == 8) ? 256 : (kid == 9) ? 512 : (kid == 10) ? 1024 : (kid == 11) ? 2048 : 0;

fn bit_set(mask:int, bit:int) -> int =
  (bit <= 0) ? 0 : (((mask / bit) % 2) == 1) ? 1 : 0;

fn eq_k2_0(s:ints) -> int = (r(s, 128) == 112 && r(s, 129) == 114 && r(s, 130) == 101 && r(s, 131) == 114 && r(s, 132) == 101 && r(s, 133) == 110) ? 1 : 0;
fn eq_k2_1(s:ints) -> int = (r(s, 134) == 100 && r(s, 135) == 101 && r(s, 136) == 114) ? 1 : 0;
fn eq_k5_0(s:ints) -> int = (r(s, 128) == 97 && r(s, 129) == 112 && r(s, 130) == 105 && r(s, 131) == 80 && r(s, 132) == 114 && r(s, 133) == 101) ? 1 : 0;
fn eq_k5_1(s:ints) -> int = (r(s, 134) == 102 && r(s, 135) == 105 && r(s, 136) == 120) ? 1 : 0;
fn eq_k6_0(s:ints) -> int = (r(s, 128) == 99 && r(s, 129) == 111 && r(s, 130) == 110 && r(s, 131) == 116 && r(s, 132) == 101 && r(s, 133) == 110) ? 1 : 0;
fn eq_k6_1(s:ints) -> int = (r(s, 134) == 116) ? 1 : 0;
fn eq_k9_0(s:ints) -> int = (r(s, 128) == 105 && r(s, 129) == 110 && r(s, 130) == 100 && r(s, 131) == 101 && r(s, 132) == 120 && r(s, 133) == 70) ? 1 : 0;
fn eq_k9_1(s:ints) -> int = (r(s, 134) == 105 && r(s, 135) == 108 && r(s, 136) == 101) ? 1 : 0;
fn eq_k10_0(s:ints) -> int = (r(s, 128) == 115 && r(s, 129) == 105 && r(s, 130) == 116 && r(s, 131) == 101 && r(s, 132) == 109 && r(s, 133) == 97) ? 1 : 0;
fn eq_k10_1(s:ints) -> int = (r(s, 134) == 112) ? 1 : 0;
fn eq_k11_0(s:ints) -> int = (r(s, 128) == 100 && r(s, 129) == 101 && r(s, 130) == 118 && r(s, 131) == 116 && r(s, 132) == 111 && r(s, 133) == 111) ? 1 : 0;
fn eq_k11_1(s:ints) -> int = (r(s, 134) == 108 && r(s, 135) == 115) ? 1 : 0;

fn match_key(s:ints, len:int) -> int =
  (len == 3 && r(s, 128) == 115 && r(s, 129) == 115 && r(s, 130) == 114) ? 0 :
  (len == 6 && r(s, 128) == 115 && r(s, 129) == 116 && r(s, 130) == 97 && r(s, 131) == 116 && r(s, 132) == 105 && r(s, 133) == 99) ? 1 :
  (len == 9 && eq_k2_0(s) == 1 && eq_k2_1(s) == 1) ? 2 :
  (len == 4 && r(s, 128) == 118 && r(s, 129) == 105 && r(s, 130) == 116 && r(s, 131) == 101) ? 3 :
  (len == 5 && r(s, 128) == 110 && r(s, 129) == 105 && r(s, 130) == 116 && r(s, 131) == 114 && r(s, 132) == 111) ? 4 :
  (len == 9 && eq_k5_0(s) == 1 && eq_k5_1(s) == 1) ? 5 :
  (len == 7 && eq_k6_0(s) == 1 && eq_k6_1(s) == 1) ? 6 :
  (len == 6 && r(s, 128) == 114 && r(s, 129) == 111 && r(s, 130) == 117 && r(s, 131) == 116 && r(s, 132) == 101 && r(s, 133) == 115) ? 7 :
  (len == 4 && r(s, 128) == 98 && r(s, 129) == 97 && r(s, 130) == 115 && r(s, 131) == 101) ? 8 :
  (len == 9 && eq_k9_0(s) == 1 && eq_k9_1(s) == 1) ? 9 :
  (len == 7 && eq_k10_0(s) == 1 && eq_k10_1(s) == 1) ? 10 :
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
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  w(v8, 265, 10);
fn load_c1(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 116) in
  let v2 = w(v1, 258, 97) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 105) in
  let v5 = w(v4, 261, 99) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 102) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 108) in
  let v11 = w(v10, 267, 115) in
  let v12 = w(v11, 268, 101) in
  w(v12, 269, 10);
fn load_c2(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 114) in
  let v2 = w(v1, 258, 101) in
  let v3 = w(v2, 259, 114) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 110) in
  let v6 = w(v5, 262, 100) in
  let v7 = w(v6, 263, 101) in
  let v8 = w(v7, 264, 114) in
  let v9 = w(v8, 265, 58) in
  let v10 = w(v9, 266, 10) in
  let v11 = w(v10, 267, 32) in
  let v12 = w(v11, 268, 32) in
  let v13 = w(v12, 269, 114) in
  let v14 = w(v13, 270, 111) in
  let v15 = w(v14, 271, 117) in
  let v16 = w(v15, 272, 116) in
  let v17 = w(v16, 273, 101) in
  let v18 = w(v17, 274, 115) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 91) in
  let v22 = w(v21, 278, 47) in
  let v23 = w(v22, 279, 93) in
  w(v23, 280, 10);
fn load_c3(s:ints) -> ints =
  let v0 = w(s, 256, 118) in
  let v1 = w(v0, 257, 105) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 10) in
  let v6 = w(v5, 262, 32) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 112) in
  let v9 = w(v8, 265, 108) in
  let v10 = w(v9, 266, 117) in
  let v11 = w(v10, 267, 103) in
  let v12 = w(v11, 268, 105) in
  let v13 = w(v12, 269, 110) in
  let v14 = w(v13, 270, 115) in
  let v15 = w(v14, 271, 58) in
  let v16 = w(v15, 272, 32) in
  let v17 = w(v16, 273, 91) in
  let v18 = w(v17, 274, 93) in
  w(v18, 275, 10);
fn load_c4(s:ints) -> ints =
  let v0 = w(s, 256, 110) in
  let v1 = w(v0, 257, 105) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 114) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 58) in
  let v6 = w(v5, 262, 10) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 112) in
  let v10 = w(v9, 266, 114) in
  let v11 = w(v10, 267, 101) in
  let v12 = w(v11, 268, 115) in
  let v13 = w(v12, 269, 101) in
  let v14 = w(v13, 270, 116) in
  let v15 = w(v14, 271, 58) in
  let v16 = w(v15, 272, 32) in
  let v17 = w(v16, 273, 110) in
  let v18 = w(v17, 274, 111) in
  let v19 = w(v18, 275, 100) in
  let v20 = w(v19, 276, 101) in
  let v21 = w(v20, 277, 45) in
  let v22 = w(v21, 278, 115) in
  let v23 = w(v22, 279, 101) in
  let v24 = w(v23, 280, 114) in
  let v25 = w(v24, 281, 118) in
  let v26 = w(v25, 282, 101) in
  let v27 = w(v26, 283, 114) in
  w(v27, 284, 10);
fn load_c5(s:ints) -> ints =
  let v0 = w(s, 256, 97) in
  let v1 = w(v0, 257, 112) in
  let v2 = w(v1, 258, 105) in
  let v3 = w(v2, 259, 80) in
  let v4 = w(v3, 260, 114) in
  let v5 = w(v4, 261, 101) in
  let v6 = w(v5, 262, 102) in
  let v7 = w(v6, 263, 105) in
  let v8 = w(v7, 264, 120) in
  let v9 = w(v8, 265, 58) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 47) in
  let v12 = w(v11, 268, 97) in
  let v13 = w(v12, 269, 112) in
  let v14 = w(v13, 270, 105) in
  w(v14, 271, 10);
fn load_c6(s:ints) -> ints =
  let v0 = w(s, 256, 99) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 110) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 110) in
  let v6 = w(v5, 262, 116) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 10) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 104) in
  let v12 = w(v11, 268, 105) in
  let v13 = w(v12, 269, 103) in
  let v14 = w(v13, 270, 104) in
  let v15 = w(v14, 271, 108) in
  let v16 = w(v15, 272, 105) in
  let v17 = w(v16, 273, 103) in
  let v18 = w(v17, 274, 104) in
  let v19 = w(v18, 275, 116) in
  let v20 = w(v19, 276, 101) in
  let v21 = w(v20, 277, 114) in
  let v22 = w(v21, 278, 58) in
  let v23 = w(v22, 279, 32) in
  let v24 = w(v23, 280, 115) in
  let v25 = w(v24, 281, 104) in
  let v26 = w(v25, 282, 105) in
  let v27 = w(v26, 283, 107) in
  let v28 = w(v27, 284, 105) in
  w(v28, 285, 10);
fn load_c7(s:ints) -> ints =
  let v0 = w(s, 256, 114) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 117) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 115) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 10) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 100) in
  let v11 = w(v10, 267, 105) in
  let v12 = w(v11, 268, 114) in
  let v13 = w(v12, 269, 58) in
  let v14 = w(v13, 270, 32) in
  let v15 = w(v14, 271, 115) in
  let v16 = w(v15, 272, 114) in
  let v17 = w(v16, 273, 99) in
  let v18 = w(v17, 274, 47) in
  let v19 = w(v18, 275, 97) in
  let v20 = w(v19, 276, 112) in
  let v21 = w(v20, 277, 112) in
  let v22 = w(v21, 278, 47) in
  let v23 = w(v22, 279, 112) in
  let v24 = w(v23, 280, 97) in
  let v25 = w(v24, 281, 103) in
  let v26 = w(v25, 282, 101) in
  let v27 = w(v26, 283, 115) in
  w(v27, 284, 10);
fn load_c8(s:ints) -> ints =
  let v0 = w(s, 256, 98) in
  let v1 = w(v0, 257, 97) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 47) in
  w(v6, 263, 10);
fn load_c9(s:ints) -> ints =
  let v0 = w(s, 256, 105) in
  let v1 = w(v0, 257, 110) in
  let v2 = w(v1, 258, 100) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 120) in
  let v5 = w(v4, 261, 70) in
  let v6 = w(v5, 262, 105) in
  let v7 = w(v6, 263, 108) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 58) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 115) in
  let v12 = w(v11, 268, 114) in
  let v13 = w(v12, 269, 99) in
  let v14 = w(v13, 270, 47) in
  let v15 = w(v14, 271, 105) in
  let v16 = w(v15, 272, 110) in
  let v17 = w(v16, 273, 100) in
  let v18 = w(v17, 274, 101) in
  let v19 = w(v18, 275, 120) in
  let v20 = w(v19, 276, 46) in
  let v21 = w(v20, 277, 104) in
  let v22 = w(v21, 278, 116) in
  let v23 = w(v22, 279, 109) in
  let v24 = w(v23, 280, 108) in
  w(v24, 281, 10);
fn load_c10(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 105) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 109) in
  let v5 = w(v4, 261, 97) in
  let v6 = w(v5, 262, 112) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 10) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 104) in
  let v12 = w(v11, 268, 111) in
  let v13 = w(v12, 269, 115) in
  let v14 = w(v13, 270, 116) in
  let v15 = w(v14, 271, 58) in
  let v16 = w(v15, 272, 32) in
  let v17 = w(v16, 273, 104) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 116) in
  let v20 = w(v19, 276, 112) in
  let v21 = w(v20, 277, 115) in
  let v22 = w(v21, 278, 58) in
  let v23 = w(v22, 279, 47) in
  let v24 = w(v23, 280, 47) in
  let v25 = w(v24, 281, 101) in
  let v26 = w(v25, 282, 120) in
  let v27 = w(v26, 283, 97) in
  let v28 = w(v27, 284, 109) in
  let v29 = w(v28, 285, 112) in
  let v30 = w(v29, 286, 108) in
  let v31 = w(v30, 287, 101) in
  let v32 = w(v31, 288, 46) in
  let v33 = w(v32, 289, 99) in
  let v34 = w(v33, 290, 111) in
  let v35 = w(v34, 291, 109) in
  w(v35, 292, 10);
fn load_c11(s:ints) -> ints =
  let v0 = w(s, 256, 100) in
  let v1 = w(v0, 257, 101) in
  let v2 = w(v1, 258, 118) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 111) in
  let v6 = w(v5, 262, 108) in
  let v7 = w(v6, 263, 115) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 116) in
  let v11 = w(v10, 267, 114) in
  let v12 = w(v11, 268, 117) in
  let v13 = w(v12, 269, 101) in
  w(v13, 270, 10);
fn load_c12(s:ints) -> ints =
  let v0 = w(s, 256, 35) in
  let v1 = w(v0, 257, 32) in
  let v2 = w(v1, 258, 99) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 109) in
  let v5 = w(v4, 261, 109) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 110) in
  let v8 = w(v7, 264, 116) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 108) in
  let v11 = w(v10, 267, 105) in
  let v12 = w(v11, 268, 110) in
  let v13 = w(v12, 269, 101) in
  let v14 = w(v13, 270, 10) in
  let v15 = w(v14, 271, 115) in
  let v16 = w(v15, 272, 115) in
  let v17 = w(v16, 273, 114) in
  let v18 = w(v17, 274, 58) in
  let v19 = w(v18, 275, 32) in
  let v20 = w(v19, 276, 102) in
  let v21 = w(v20, 277, 97) in
  let v22 = w(v21, 278, 108) in
  let v23 = w(v22, 279, 115) in
  let v24 = w(v23, 280, 101) in
  w(v24, 281, 10);
fn load_c13(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 13) in
  let v10 = w(v9, 266, 10) in
  let v11 = w(v10, 267, 98) in
  let v12 = w(v11, 268, 97) in
  let v13 = w(v12, 269, 115) in
  let v14 = w(v13, 270, 101) in
  let v15 = w(v14, 271, 58) in
  let v16 = w(v15, 272, 32) in
  let v17 = w(v16, 273, 47) in
  let v18 = w(v17, 274, 97) in
  let v19 = w(v18, 275, 112) in
  let v20 = w(v19, 276, 112) in
  let v21 = w(v20, 277, 13) in
  w(v21, 278, 10);
fn load_c14(s:ints) -> ints =
  let v0 = w(s, 256, 10) in
  let v1 = w(v0, 257, 35) in
  let v2 = w(v1, 258, 32) in
  let v3 = w(v2, 259, 108) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 97) in
  let v6 = w(v5, 262, 100) in
  let v7 = w(v6, 263, 105) in
  let v8 = w(v7, 264, 110) in
  let v9 = w(v8, 265, 103) in
  let v10 = w(v9, 266, 10) in
  let v11 = w(v10, 267, 10) in
  let v12 = w(v11, 268, 97) in
  let v13 = w(v12, 269, 112) in
  let v14 = w(v13, 270, 105) in
  let v15 = w(v14, 271, 80) in
  let v16 = w(v15, 272, 114) in
  let v17 = w(v16, 273, 101) in
  let v18 = w(v17, 274, 102) in
  let v19 = w(v18, 275, 105) in
  let v20 = w(v19, 276, 120) in
  let v21 = w(v20, 277, 58) in
  let v22 = w(v21, 278, 32) in
  let v23 = w(v22, 279, 47) in
  let v24 = w(v23, 280, 118) in
  let v25 = w(v24, 281, 49) in
  let v26 = w(v25, 282, 10) in
  w(v26, 283, 10);
fn load_c15(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 10) in
  let v10 = w(v9, 266, 115) in
  let v11 = w(v10, 267, 116) in
  let v12 = w(v11, 268, 97) in
  let v13 = w(v12, 269, 116) in
  let v14 = w(v13, 270, 105) in
  let v15 = w(v14, 271, 99) in
  let v16 = w(v15, 272, 58) in
  let v17 = w(v16, 273, 32) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 114) in
  let v20 = w(v19, 276, 117) in
  let v21 = w(v20, 277, 101) in
  let v22 = w(v21, 278, 10) in
  let v23 = w(v22, 279, 112) in
  let v24 = w(v23, 280, 114) in
  let v25 = w(v24, 281, 101) in
  let v26 = w(v25, 282, 114) in
  let v27 = w(v26, 283, 101) in
  let v28 = w(v27, 284, 110) in
  let v29 = w(v28, 285, 100) in
  let v30 = w(v29, 286, 101) in
  let v31 = w(v30, 287, 114) in
  let v32 = w(v31, 288, 58) in
  let v33 = w(v32, 289, 32) in
  let v34 = w(v33, 290, 123) in
  let v35 = w(v34, 291, 125) in
  w(v35, 292, 10);
fn load_c16(s:ints) -> ints =
  let v0 = w(s, 256, 118) in
  let v1 = w(v0, 257, 105) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 123) in
  let v7 = w(v6, 263, 125) in
  let v8 = w(v7, 264, 10) in
  let v9 = w(v8, 265, 110) in
  let v10 = w(v9, 266, 105) in
  let v11 = w(v10, 267, 116) in
  let v12 = w(v11, 268, 114) in
  let v13 = w(v12, 269, 111) in
  let v14 = w(v13, 270, 58) in
  let v15 = w(v14, 271, 10) in
  let v16 = w(v15, 272, 32) in
  let v17 = w(v16, 273, 32) in
  let v18 = w(v17, 274, 109) in
  let v19 = w(v18, 275, 105) in
  let v20 = w(v19, 276, 110) in
  let v21 = w(v20, 277, 105) in
  let v22 = w(v21, 278, 102) in
  let v23 = w(v22, 279, 121) in
  let v24 = w(v23, 280, 58) in
  let v25 = w(v24, 281, 32) in
  let v26 = w(v25, 282, 116) in
  let v27 = w(v26, 283, 114) in
  let v28 = w(v27, 284, 117) in
  let v29 = w(v28, 285, 101) in
  let v30 = w(v29, 286, 10) in
  let v31 = w(v30, 287, 99) in
  let v32 = w(v31, 288, 111) in
  let v33 = w(v32, 289, 110) in
  let v34 = w(v33, 290, 116) in
  let v35 = w(v34, 291, 101) in
  let v36 = w(v35, 292, 110) in
  let v37 = w(v36, 293, 116) in
  let v38 = w(v37, 294, 58) in
  let v39 = w(v38, 295, 32) in
  let v40 = w(v39, 296, 123) in
  let v41 = w(v40, 297, 125) in
  w(v41, 298, 10);
fn load_c17(s:ints) -> ints =
  let v0 = w(s, 256, 114) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 117) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 115) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 123) in
  let v9 = w(v8, 265, 125) in
  let v10 = w(v9, 266, 10) in
  let v11 = w(v10, 267, 98) in
  let v12 = w(v11, 268, 97) in
  let v13 = w(v12, 269, 115) in
  let v14 = w(v13, 270, 101) in
  let v15 = w(v14, 271, 58) in
  let v16 = w(v15, 272, 32) in
  let v17 = w(v16, 273, 47) in
  let v18 = w(v17, 274, 10) in
  let v19 = w(v18, 275, 105) in
  let v20 = w(v19, 276, 110) in
  let v21 = w(v20, 277, 100) in
  let v22 = w(v21, 278, 101) in
  let v23 = w(v22, 279, 120) in
  let v24 = w(v23, 280, 70) in
  let v25 = w(v24, 281, 105) in
  let v26 = w(v25, 282, 108) in
  let v27 = w(v26, 283, 101) in
  let v28 = w(v27, 284, 58) in
  let v29 = w(v28, 285, 32) in
  let v30 = w(v29, 286, 105) in
  let v31 = w(v30, 287, 110) in
  let v32 = w(v31, 288, 100) in
  let v33 = w(v32, 289, 101) in
  let v34 = w(v33, 290, 120) in
  let v35 = w(v34, 291, 46) in
  let v36 = w(v35, 292, 104) in
  let v37 = w(v36, 293, 116) in
  let v38 = w(v37, 294, 109) in
  let v39 = w(v38, 295, 108) in
  w(v39, 296, 10);
fn load_c18(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 105) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 109) in
  let v5 = w(v4, 261, 97) in
  let v6 = w(v5, 262, 112) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 123) in
  let v10 = w(v9, 266, 125) in
  let v11 = w(v10, 267, 10) in
  let v12 = w(v11, 268, 35) in
  let v13 = w(v12, 269, 32) in
  let v14 = w(v13, 270, 116) in
  let v15 = w(v14, 271, 114) in
  let v16 = w(v15, 272, 97) in
  let v17 = w(v16, 273, 105) in
  let v18 = w(v17, 274, 108) in
  let v19 = w(v18, 275, 105) in
  let v20 = w(v19, 276, 110) in
  let v21 = w(v20, 277, 103) in
  let v22 = w(v21, 278, 32) in
  let v23 = w(v22, 279, 99) in
  let v24 = w(v23, 280, 111) in
  let v25 = w(v24, 281, 109) in
  let v26 = w(v25, 282, 109) in
  let v27 = w(v26, 283, 101) in
  let v28 = w(v27, 284, 110) in
  let v29 = w(v28, 285, 116) in
  w(v29, 286, 10);
fn load_c19(s:ints) -> ints =
  let v0 = w(s, 256, 100) in
  let v1 = w(v0, 257, 101) in
  let v2 = w(v1, 258, 118) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 111) in
  let v6 = w(v5, 262, 108) in
  let v7 = w(v6, 263, 115) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 102) in
  let v11 = w(v10, 267, 97) in
  let v12 = w(v11, 268, 108) in
  let v13 = w(v12, 269, 115) in
  let v14 = w(v13, 270, 101) in
  let v15 = w(v14, 271, 10) in
  let v16 = w(v15, 272, 35) in
  let v17 = w(v16, 273, 32) in
  let v18 = w(v17, 274, 111) in
  let v19 = w(v18, 275, 107) in
  let v20 = w(v19, 276, 10) in
  let v21 = w(v20, 277, 115) in
  let v22 = w(v21, 278, 115) in
  let v23 = w(v22, 279, 114) in
  let v24 = w(v23, 280, 58) in
  let v25 = w(v24, 281, 32) in
  let v26 = w(v25, 282, 116) in
  let v27 = w(v26, 283, 114) in
  let v28 = w(v27, 284, 117) in
  let v29 = w(v28, 285, 101) in
  w(v29, 286, 10);
fn load_c20(s:ints) -> ints =
  s;
fn load_c21(s:ints) -> ints =
  let v0 = w(s, 256, 117) in
  let v1 = w(v0, 257, 110) in
  let v2 = w(v1, 258, 107) in
  let v3 = w(v2, 259, 110) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 119) in
  let v6 = w(v5, 262, 110) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 116) in
  let v10 = w(v9, 266, 114) in
  let v11 = w(v10, 267, 117) in
  let v12 = w(v11, 268, 101) in
  w(v12, 269, 10);
fn load_c22(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 10) in
  let v10 = w(v9, 266, 115) in
  let v11 = w(v10, 267, 115) in
  let v12 = w(v11, 268, 114) in
  let v13 = w(v12, 269, 58) in
  let v14 = w(v13, 270, 32) in
  let v15 = w(v14, 271, 102) in
  let v16 = w(v15, 272, 97) in
  let v17 = w(v16, 273, 108) in
  let v18 = w(v17, 274, 115) in
  let v19 = w(v18, 275, 101) in
  w(v19, 276, 10);
fn load_c23(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 116) in
  let v2 = w(v1, 258, 97) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 105) in
  let v5 = w(v4, 261, 99) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 116) in
  let v9 = w(v8, 265, 114) in
  let v10 = w(v9, 266, 117) in
  let v11 = w(v10, 267, 101) in
  let v12 = w(v11, 268, 10) in
  let v13 = w(v12, 269, 115) in
  let v14 = w(v13, 270, 116) in
  let v15 = w(v14, 271, 97) in
  let v16 = w(v15, 272, 116) in
  let v17 = w(v16, 273, 105) in
  let v18 = w(v17, 274, 99) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 102) in
  let v22 = w(v21, 278, 97) in
  let v23 = w(v22, 279, 108) in
  let v24 = w(v23, 280, 115) in
  let v25 = w(v24, 281, 101) in
  w(v25, 282, 10);
fn load_c24(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 114) in
  let v2 = w(v1, 258, 101) in
  let v3 = w(v2, 259, 114) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 110) in
  let v6 = w(v5, 262, 100) in
  let v7 = w(v6, 263, 101) in
  let v8 = w(v7, 264, 114) in
  let v9 = w(v8, 265, 58) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 123) in
  let v12 = w(v11, 268, 125) in
  let v13 = w(v12, 269, 10) in
  let v14 = w(v13, 270, 112) in
  let v15 = w(v14, 271, 114) in
  let v16 = w(v15, 272, 101) in
  let v17 = w(v16, 273, 114) in
  let v18 = w(v17, 274, 101) in
  let v19 = w(v18, 275, 110) in
  let v20 = w(v19, 276, 100) in
  let v21 = w(v20, 277, 101) in
  let v22 = w(v21, 278, 114) in
  let v23 = w(v22, 279, 58) in
  let v24 = w(v23, 280, 32) in
  let v25 = w(v24, 281, 123) in
  let v26 = w(v25, 282, 125) in
  w(v26, 283, 10);
fn load_c25(s:ints) -> ints =
  let v0 = w(s, 256, 118) in
  let v1 = w(v0, 257, 105) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 123) in
  let v7 = w(v6, 263, 125) in
  let v8 = w(v7, 264, 10) in
  let v9 = w(v8, 265, 118) in
  let v10 = w(v9, 266, 105) in
  let v11 = w(v10, 267, 116) in
  let v12 = w(v11, 268, 101) in
  let v13 = w(v12, 269, 58) in
  let v14 = w(v13, 270, 32) in
  let v15 = w(v14, 271, 123) in
  let v16 = w(v15, 272, 125) in
  w(v16, 273, 10);
fn load_c26(s:ints) -> ints =
  let v0 = w(s, 256, 110) in
  let v1 = w(v0, 257, 105) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 114) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 58) in
  let v6 = w(v5, 262, 32) in
  let v7 = w(v6, 263, 123) in
  let v8 = w(v7, 264, 125) in
  let v9 = w(v8, 265, 10) in
  let v10 = w(v9, 266, 110) in
  let v11 = w(v10, 267, 105) in
  let v12 = w(v11, 268, 116) in
  let v13 = w(v12, 269, 114) in
  let v14 = w(v13, 270, 111) in
  let v15 = w(v14, 271, 58) in
  let v16 = w(v15, 272, 32) in
  let v17 = w(v16, 273, 123) in
  let v18 = w(v17, 274, 125) in
  w(v18, 275, 10);
fn load_c27(s:ints) -> ints =
  let v0 = w(s, 256, 97) in
  let v1 = w(v0, 257, 112) in
  let v2 = w(v1, 258, 105) in
  let v3 = w(v2, 259, 80) in
  let v4 = w(v3, 260, 114) in
  let v5 = w(v4, 261, 101) in
  let v6 = w(v5, 262, 102) in
  let v7 = w(v6, 263, 105) in
  let v8 = w(v7, 264, 120) in
  let v9 = w(v8, 265, 58) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 47) in
  let v12 = w(v11, 268, 97) in
  let v13 = w(v12, 269, 10) in
  let v14 = w(v13, 270, 97) in
  let v15 = w(v14, 271, 112) in
  let v16 = w(v15, 272, 105) in
  let v17 = w(v16, 273, 80) in
  let v18 = w(v17, 274, 114) in
  let v19 = w(v18, 275, 101) in
  let v20 = w(v19, 276, 102) in
  let v21 = w(v20, 277, 105) in
  let v22 = w(v21, 278, 120) in
  let v23 = w(v22, 279, 58) in
  let v24 = w(v23, 280, 32) in
  let v25 = w(v24, 281, 47) in
  let v26 = w(v25, 282, 98) in
  w(v26, 283, 10);
fn load_c28(s:ints) -> ints =
  let v0 = w(s, 256, 99) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 110) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 110) in
  let v6 = w(v5, 262, 116) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 123) in
  let v10 = w(v9, 266, 125) in
  let v11 = w(v10, 267, 10) in
  let v12 = w(v11, 268, 99) in
  let v13 = w(v12, 269, 111) in
  let v14 = w(v13, 270, 110) in
  let v15 = w(v14, 271, 116) in
  let v16 = w(v15, 272, 101) in
  let v17 = w(v16, 273, 110) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 123) in
  let v22 = w(v21, 278, 125) in
  w(v22, 279, 10);
fn load_c29(s:ints) -> ints =
  let v0 = w(s, 256, 114) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 117) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 115) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 123) in
  let v9 = w(v8, 265, 125) in
  let v10 = w(v9, 266, 10) in
  let v11 = w(v10, 267, 114) in
  let v12 = w(v11, 268, 111) in
  let v13 = w(v12, 269, 117) in
  let v14 = w(v13, 270, 116) in
  let v15 = w(v14, 271, 101) in
  let v16 = w(v15, 272, 115) in
  let v17 = w(v16, 273, 58) in
  let v18 = w(v17, 274, 32) in
  let v19 = w(v18, 275, 123) in
  let v20 = w(v19, 276, 125) in
  w(v20, 277, 10);
fn load_c30(s:ints) -> ints =
  let v0 = w(s, 256, 98) in
  let v1 = w(v0, 257, 97) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 47) in
  let v7 = w(v6, 263, 97) in
  let v8 = w(v7, 264, 10) in
  let v9 = w(v8, 265, 98) in
  let v10 = w(v9, 266, 97) in
  let v11 = w(v10, 267, 115) in
  let v12 = w(v11, 268, 101) in
  let v13 = w(v12, 269, 58) in
  let v14 = w(v13, 270, 32) in
  let v15 = w(v14, 271, 47) in
  let v16 = w(v15, 272, 98) in
  w(v16, 273, 10);
fn load_c31(s:ints) -> ints =
  let v0 = w(s, 256, 105) in
  let v1 = w(v0, 257, 110) in
  let v2 = w(v1, 258, 100) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 120) in
  let v5 = w(v4, 261, 70) in
  let v6 = w(v5, 262, 105) in
  let v7 = w(v6, 263, 108) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 58) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 97) in
  let v12 = w(v11, 268, 10) in
  let v13 = w(v12, 269, 105) in
  let v14 = w(v13, 270, 110) in
  let v15 = w(v14, 271, 100) in
  let v16 = w(v15, 272, 101) in
  let v17 = w(v16, 273, 120) in
  let v18 = w(v17, 274, 70) in
  let v19 = w(v18, 275, 105) in
  let v20 = w(v19, 276, 108) in
  let v21 = w(v20, 277, 101) in
  let v22 = w(v21, 278, 58) in
  let v23 = w(v22, 279, 32) in
  let v24 = w(v23, 280, 98) in
  w(v24, 281, 10);
fn load_c32(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 105) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 109) in
  let v5 = w(v4, 261, 97) in
  let v6 = w(v5, 262, 112) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 123) in
  let v10 = w(v9, 266, 125) in
  let v11 = w(v10, 267, 10) in
  let v12 = w(v11, 268, 115) in
  let v13 = w(v12, 269, 105) in
  let v14 = w(v13, 270, 116) in
  let v15 = w(v14, 271, 101) in
  let v16 = w(v15, 272, 109) in
  let v17 = w(v16, 273, 97) in
  let v18 = w(v17, 274, 112) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 123) in
  let v22 = w(v21, 278, 125) in
  w(v22, 279, 10);
fn load_c33(s:ints) -> ints =
  let v0 = w(s, 256, 100) in
  let v1 = w(v0, 257, 101) in
  let v2 = w(v1, 258, 118) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 111) in
  let v6 = w(v5, 262, 108) in
  let v7 = w(v6, 263, 115) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 116) in
  let v11 = w(v10, 267, 114) in
  let v12 = w(v11, 268, 117) in
  let v13 = w(v12, 269, 101) in
  let v14 = w(v13, 270, 10) in
  let v15 = w(v14, 271, 100) in
  let v16 = w(v15, 272, 101) in
  let v17 = w(v16, 273, 118) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 111) in
  let v20 = w(v19, 276, 111) in
  let v21 = w(v20, 277, 108) in
  let v22 = w(v21, 278, 115) in
  let v23 = w(v22, 279, 58) in
  let v24 = w(v23, 280, 32) in
  let v25 = w(v24, 281, 102) in
  let v26 = w(v25, 282, 97) in
  let v27 = w(v26, 283, 108) in
  let v28 = w(v27, 284, 115) in
  let v29 = w(v28, 285, 101) in
  w(v29, 286, 10);
fn load_c34(s:ints) -> ints =
  let v0 = w(s, 256, 9) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 114) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 116) in
  let v7 = w(v6, 263, 114) in
  let v8 = w(v7, 264, 117) in
  let v9 = w(v8, 265, 101) in
  w(v9, 266, 10);
fn load_c35(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 9) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  w(v8, 265, 10);
fn load_c36(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  w(v8, 265, 13);
fn load_c37(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 0) in
  w(v9, 266, 10);
fn load_c38(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 7) in
  w(v9, 266, 10);
fn load_c39(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 27) in
  w(v9, 266, 10);
fn load_c40(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 127) in
  w(v9, 266, 10);
fn load_c41(s:ints) -> ints =
  let v0 = w(s, 256, 58) in
  let v1 = w(v0, 257, 32) in
  let v2 = w(v1, 258, 118) in
  let v3 = w(v2, 259, 97) in
  let v4 = w(v3, 260, 108) in
  let v5 = w(v4, 261, 117) in
  let v6 = w(v5, 262, 101) in
  w(v6, 263, 10);
fn load_c42(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 32) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 114) in
  let v6 = w(v5, 262, 117) in
  let v7 = w(v6, 263, 101) in
  w(v7, 264, 10);
fn load_c43(s:ints) -> ints =
  let v0 = w(s, 256, 83) in
  let v1 = w(v0, 257, 83) in
  let v2 = w(v1, 258, 82) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  w(v8, 265, 10);
fn load_c44(s:ints) -> ints =
  let v0 = w(s, 256, 110) in
  let v1 = w(v0, 257, 105) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 114) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 95) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 120) in
  let v8 = w(v7, 264, 116) in
  let v9 = w(v8, 265, 114) in
  let v10 = w(v9, 266, 97) in
  let v11 = w(v10, 267, 58) in
  let v12 = w(v11, 268, 32) in
  let v13 = w(v12, 269, 49) in
  w(v13, 270, 10);
fn load_c45(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 32) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 114) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 116) in
  let v7 = w(v6, 263, 114) in
  let v8 = w(v7, 264, 117) in
  let v9 = w(v8, 265, 101) in
  w(v9, 266, 10);
fn load_c46(s:ints) -> ints =
  let v0 = w(s, 256, 118) in
  let v1 = w(v0, 257, 105) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 49) in
  let v7 = w(v6, 263, 13) in
  let v8 = w(v7, 264, 10) in
  let v9 = w(v8, 265, 117) in
  let v10 = w(v9, 266, 110) in
  let v11 = w(v10, 267, 107) in
  let v12 = w(v11, 268, 110) in
  let v13 = w(v12, 269, 111) in
  let v14 = w(v13, 270, 119) in
  let v15 = w(v14, 271, 110) in
  let v16 = w(v15, 272, 58) in
  let v17 = w(v16, 273, 32) in
  let v18 = w(v17, 274, 50) in
  let v19 = w(v18, 275, 13) in
  w(v19, 276, 10);
fn load_c47(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 117) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 10) in
  let v10 = w(v9, 266, 35) in
  let v11 = w(v10, 267, 32) in
  let v12 = w(v11, 268, 111) in
  let v13 = w(v12, 269, 107) in
  let v14 = w(v13, 270, 10) in
  let v15 = w(v14, 271, 9) in
  let v16 = w(v15, 272, 118) in
  let v17 = w(v16, 273, 105) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 101) in
  let v20 = w(v19, 276, 58) in
  let v21 = w(v20, 277, 32) in
  let v22 = w(v21, 278, 120) in
  w(v22, 279, 10);

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in let r0 = run_case(l0, 0, 10, 1) in
  let l1 = load_c1(r0) in let r1 = run_case(l1, 1, 14, 1) in
  let l2 = load_c2(r1) in let r2 = run_case(l2, 2, 25, 1) in
  let l3 = load_c3(r2) in let r3 = run_case(l3, 3, 20, 1) in
  let l4 = load_c4(r3) in let r4 = run_case(l4, 4, 29, 1) in
  let l5 = load_c5(r4) in let r5 = run_case(l5, 5, 16, 1) in
  let l6 = load_c6(r5) in let r6 = run_case(l6, 6, 30, 1) in
  let l7 = load_c7(r6) in let r7 = run_case(l7, 7, 29, 1) in
  let l8 = load_c8(r7) in let r8 = run_case(l8, 8, 8, 1) in
  let l9 = load_c9(r8) in let r9 = run_case(l9, 9, 26, 1) in
  let l10 = load_c10(r9) in let r10 = run_case(l10, 10, 37, 1) in
  let l11 = load_c11(r10) in let r11 = run_case(l11, 11, 15, 1) in
  let l12 = load_c12(r11) in let r12 = run_case(l12, 12, 26, 1) in
  let l13 = load_c13(r12) in let r13 = run_case(l13, 13, 23, 1) in
  let l14 = load_c14(r13) in let r14 = run_case(l14, 14, 28, 1) in
  let l15 = load_c15(r14) in let r15 = run_case(l15, 15, 37, 1) in
  let l16 = load_c16(r15) in let r16 = run_case(l16, 16, 43, 1) in
  let l17 = load_c17(r16) in let r17 = run_case(l17, 17, 41, 1) in
  let l18 = load_c18(r17) in let r18 = run_case(l18, 18, 31, 1) in
  let l19 = load_c19(r18) in let r19 = run_case(l19, 19, 31, 1) in
  let l20 = load_c20(r19) in let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in let r21 = run_case(l21, 21, 14, 0) in
  let l22 = load_c22(r21) in let r22 = run_case(l22, 22, 21, 0) in
  let l23 = load_c23(r22) in let r23 = run_case(l23, 23, 27, 0) in
  let l24 = load_c24(r23) in let r24 = run_case(l24, 24, 28, 0) in
  let l25 = load_c25(r24) in let r25 = run_case(l25, 25, 18, 0) in
  let l26 = load_c26(r25) in let r26 = run_case(l26, 26, 20, 0) in
  let l27 = load_c27(r26) in let r27 = run_case(l27, 27, 28, 0) in
  let l28 = load_c28(r27) in let r28 = run_case(l28, 28, 24, 0) in
  let l29 = load_c29(r28) in let r29 = run_case(l29, 29, 22, 0) in
  let l30 = load_c30(r29) in let r30 = run_case(l30, 30, 18, 0) in
  let l31 = load_c31(r30) in let r31 = run_case(l31, 31, 26, 0) in
  let l32 = load_c32(r31) in let r32 = run_case(l32, 32, 24, 0) in
  let l33 = load_c33(r32) in let r33 = run_case(l33, 33, 31, 0) in
  let l34 = load_c34(r33) in let r34 = run_case(l34, 34, 11, 0) in
  let l35 = load_c35(r34) in let r35 = run_case(l35, 35, 10, 0) in
  let l36 = load_c36(r35) in let r36 = run_case(l36, 36, 10, 0) in
  let l37 = load_c37(r36) in let r37 = run_case(l37, 37, 11, 0) in
  let l38 = load_c38(r37) in let r38 = run_case(l38, 38, 11, 0) in
  let l39 = load_c39(r38) in let r39 = run_case(l39, 39, 11, 0) in
  let l40 = load_c40(r39) in let r40 = run_case(l40, 40, 11, 0) in
  let l41 = load_c41(r40) in let r41 = run_case(l41, 41, 8, 0) in
  let l42 = load_c42(r41) in let r42 = run_case(l42, 42, 9, 0) in
  let l43 = load_c43(r42) in let r43 = run_case(l43, 43, 10, 0) in
  let l44 = load_c44(r43) in let r44 = run_case(l44, 44, 15, 0) in
  let l45 = load_c45(r44) in let r45 = run_case(l45, 45, 11, 0) in
  let l46 = load_c46(r45) in let r46 = run_case(l46, 46, 21, 0) in
  let l47 = load_c47(r46) in let r47 = run_case(l47, 47, 24, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0, 0) in
  w(sc1, 61, 48);
