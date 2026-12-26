// Feathers.js YAML Microservices Config Validator — Pure GS zero-libc ELF64
// Strict top-level YAML allowlist validator: # comments, LF/CRLF, tab & control-byte rejection,
// 12-bit duplicate top-level key mask via staged pending slot (572 -> 560).
// Allowlisted keys: host, port, public, paginate, authentication, origins, mongodb, postgres, sqlite, redis, logger, tls

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn key_bit(kid:int) -> int =
  (kid == 0) ? 1 : (kid == 1) ? 2 : (kid == 2) ? 4 : (kid == 3) ? 8 :
  (kid == 4) ? 16 : (kid == 5) ? 32 : (kid == 6) ? 64 : (kid == 7) ? 128 :
  (kid == 8) ? 256 : (kid == 9) ? 512 : (kid == 10) ? 1024 : (kid == 11) ? 2048 : 0;

fn bit_set(mask:int, bit:int) -> int =
  (bit <= 0) ? 0 : (((mask / bit) % 2) == 1) ? 1 : 0;

fn eq_k4_0(s:ints) -> int = (r(s, 128) == 97 && r(s, 129) == 117 && r(s, 130) == 116 && r(s, 131) == 104 && r(s, 132) == 101 && r(s, 133) == 110 && r(s, 134) == 116 && r(s, 135) == 105) ? 1 : 0;
fn eq_k4_1(s:ints) -> int = (r(s, 136) == 99 && r(s, 137) == 97 && r(s, 138) == 116 && r(s, 139) == 105 && r(s, 140) == 111 && r(s, 141) == 110) ? 1 : 0;

fn match_key(s:ints, len:int) -> int =
  (len == 4 && r(s, 128) == 104 && r(s, 129) == 111 && r(s, 130) == 115 && r(s, 131) == 116) ? 0 :
  (len == 4 && r(s, 128) == 112 && r(s, 129) == 111 && r(s, 130) == 114 && r(s, 131) == 116) ? 1 :
  (len == 6 && r(s, 128) == 112 && r(s, 129) == 117 && r(s, 130) == 98 && r(s, 131) == 108 && r(s, 132) == 105 && r(s, 133) == 99) ? 2 :
  (len == 8 && r(s, 128) == 112 && r(s, 129) == 97 && r(s, 130) == 103 && r(s, 131) == 105 && r(s, 132) == 110 && r(s, 133) == 97 && r(s, 134) == 116 && r(s, 135) == 101) ? 3 :
  (len == 14 && eq_k4_0(s) == 1 && eq_k4_1(s) == 1) ? 4 :
  (len == 7 && r(s, 128) == 111 && r(s, 129) == 114 && r(s, 130) == 105 && r(s, 131) == 103 && r(s, 132) == 105 && r(s, 133) == 110 && r(s, 134) == 115) ? 5 :
  (len == 7 && r(s, 128) == 109 && r(s, 129) == 111 && r(s, 130) == 110 && r(s, 131) == 103 && r(s, 132) == 111 && r(s, 133) == 100 && r(s, 134) == 98) ? 6 :
  (len == 8 && r(s, 128) == 112 && r(s, 129) == 111 && r(s, 130) == 115 && r(s, 131) == 116 && r(s, 132) == 103 && r(s, 133) == 114 && r(s, 134) == 101 && r(s, 135) == 115) ? 7 :
  (len == 6 && r(s, 128) == 115 && r(s, 129) == 113 && r(s, 130) == 108 && r(s, 131) == 105 && r(s, 132) == 116 && r(s, 133) == 101) ? 8 :
  (len == 5 && r(s, 128) == 114 && r(s, 129) == 101 && r(s, 130) == 100 && r(s, 131) == 105 && r(s, 132) == 115) ? 9 :
  (len == 6 && r(s, 128) == 108 && r(s, 129) == 111 && r(s, 130) == 103 && r(s, 131) == 103 && r(s, 132) == 101 && r(s, 133) == 114) ? 10 :
  (len == 3 && r(s, 128) == 116 && r(s, 129) == 108 && r(s, 130) == 115) ? 11 : -1;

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
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 108) in
  let v7 = w(v6, 263, 111) in
  let v8 = w(v7, 264, 99) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 108) in
  let v11 = w(v10, 267, 104) in
  let v12 = w(v11, 268, 111) in
  let v13 = w(v12, 269, 115) in
  let v14 = w(v13, 270, 116) in
  v14;
fn load_c1(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 51) in
  let v7 = w(v6, 263, 48) in
  let v8 = w(v7, 264, 51) in
  let v9 = w(v8, 265, 48) in
  let v10 = w(v9, 266, 10) in
  v10;
fn load_c2(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 117) in
  let v2 = w(v1, 258, 98) in
  let v3 = w(v2, 259, 108) in
  let v4 = w(v3, 260, 105) in
  let v5 = w(v4, 261, 99) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 46) in
  let v9 = w(v8, 265, 46) in
  let v10 = w(v9, 266, 47) in
  let v11 = w(v10, 267, 112) in
  let v12 = w(v11, 268, 117) in
  let v13 = w(v12, 269, 98) in
  let v14 = w(v13, 270, 108) in
  let v15 = w(v14, 271, 105) in
  let v16 = w(v15, 272, 99) in
  let v17 = w(v16, 273, 13) in
  let v18 = w(v17, 274, 10) in
  v18;
fn load_c3(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 97) in
  let v2 = w(v1, 258, 103) in
  let v3 = w(v2, 259, 105) in
  let v4 = w(v3, 260, 110) in
  let v5 = w(v4, 261, 97) in
  let v6 = w(v5, 262, 116) in
  let v7 = w(v6, 263, 101) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 10) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 32) in
  let v12 = w(v11, 268, 100) in
  let v13 = w(v12, 269, 101) in
  let v14 = w(v13, 270, 102) in
  let v15 = w(v14, 271, 97) in
  let v16 = w(v15, 272, 117) in
  let v17 = w(v16, 273, 108) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 49) in
  let v22 = w(v21, 278, 48) in
  let v23 = w(v22, 279, 10) in
  v23;
fn load_c4(s:ints) -> ints =
  let v0 = w(s, 256, 97) in
  let v1 = w(v0, 257, 117) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 104) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 110) in
  let v6 = w(v5, 262, 116) in
  let v7 = w(v6, 263, 105) in
  let v8 = w(v7, 264, 99) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 116) in
  let v11 = w(v10, 267, 105) in
  let v12 = w(v11, 268, 111) in
  let v13 = w(v12, 269, 110) in
  let v14 = w(v13, 270, 58) in
  let v15 = w(v14, 271, 10) in
  let v16 = w(v15, 272, 32) in
  let v17 = w(v16, 273, 32) in
  let v18 = w(v17, 274, 115) in
  let v19 = w(v18, 275, 101) in
  let v20 = w(v19, 276, 99) in
  let v21 = w(v20, 277, 114) in
  let v22 = w(v21, 278, 101) in
  let v23 = w(v22, 279, 116) in
  let v24 = w(v23, 280, 58) in
  let v25 = w(v24, 281, 32) in
  let v26 = w(v25, 282, 115) in
  let v27 = w(v26, 283, 10) in
  v27;
fn load_c5(s:ints) -> ints =
  let v0 = w(s, 256, 111) in
  let v1 = w(v0, 257, 114) in
  let v2 = w(v1, 258, 105) in
  let v3 = w(v2, 259, 103) in
  let v4 = w(v3, 260, 105) in
  let v5 = w(v4, 261, 110) in
  let v6 = w(v5, 262, 115) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 10) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 45) in
  let v12 = w(v11, 268, 32) in
  let v13 = w(v12, 269, 104) in
  let v14 = w(v13, 270, 116) in
  let v15 = w(v14, 271, 116) in
  let v16 = w(v15, 272, 112) in
  let v17 = w(v16, 273, 58) in
  let v18 = w(v17, 274, 47) in
  let v19 = w(v18, 275, 47) in
  let v20 = w(v19, 276, 108) in
  let v21 = w(v20, 277, 111) in
  let v22 = w(v21, 278, 99) in
  let v23 = w(v22, 279, 97) in
  let v24 = w(v23, 280, 108) in
  let v25 = w(v24, 281, 104) in
  let v26 = w(v25, 282, 111) in
  let v27 = w(v26, 283, 115) in
  let v28 = w(v27, 284, 116) in
  let v29 = w(v28, 285, 58) in
  let v30 = w(v29, 286, 51) in
  let v31 = w(v30, 287, 48) in
  let v32 = w(v31, 288, 48) in
  let v33 = w(v32, 289, 48) in
  let v34 = w(v33, 290, 10) in
  v34;
fn load_c6(s:ints) -> ints =
  let v0 = w(s, 256, 109) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 110) in
  let v3 = w(v2, 259, 103) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 100) in
  let v6 = w(v5, 262, 98) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 109) in
  let v10 = w(v9, 266, 111) in
  let v11 = w(v10, 267, 110) in
  let v12 = w(v11, 268, 103) in
  let v13 = w(v12, 269, 111) in
  let v14 = w(v13, 270, 100) in
  let v15 = w(v14, 271, 98) in
  let v16 = w(v15, 272, 58) in
  let v17 = w(v16, 273, 47) in
  let v18 = w(v17, 274, 47) in
  let v19 = w(v18, 275, 108) in
  let v20 = w(v19, 276, 111) in
  let v21 = w(v20, 277, 99) in
  let v22 = w(v21, 278, 97) in
  let v23 = w(v22, 279, 108) in
  let v24 = w(v23, 280, 104) in
  let v25 = w(v24, 281, 111) in
  let v26 = w(v25, 282, 115) in
  let v27 = w(v26, 283, 116) in
  let v28 = w(v27, 284, 47) in
  let v29 = w(v28, 285, 100) in
  let v30 = w(v29, 286, 98) in
  let v31 = w(v30, 287, 10) in
  v31;
fn load_c7(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 103) in
  let v5 = w(v4, 261, 114) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 115) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 112) in
  let v11 = w(v10, 267, 111) in
  let v12 = w(v11, 268, 115) in
  let v13 = w(v12, 269, 116) in
  let v14 = w(v13, 270, 103) in
  let v15 = w(v14, 271, 114) in
  let v16 = w(v15, 272, 101) in
  let v17 = w(v16, 273, 115) in
  let v18 = w(v17, 274, 58) in
  let v19 = w(v18, 275, 47) in
  let v20 = w(v19, 276, 47) in
  let v21 = w(v20, 277, 108) in
  let v22 = w(v21, 278, 111) in
  let v23 = w(v22, 279, 99) in
  let v24 = w(v23, 280, 97) in
  let v25 = w(v24, 281, 108) in
  let v26 = w(v25, 282, 104) in
  let v27 = w(v26, 283, 111) in
  let v28 = w(v27, 284, 115) in
  let v29 = w(v28, 285, 116) in
  let v30 = w(v29, 286, 47) in
  let v31 = w(v30, 287, 100) in
  let v32 = w(v31, 288, 98) in
  let v33 = w(v32, 289, 10) in
  v33;
fn load_c8(s:ints) -> ints =
  let v0 = w(s, 256, 115) in
  let v1 = w(v0, 257, 113) in
  let v2 = w(v1, 258, 108) in
  let v3 = w(v2, 259, 105) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 101) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 115) in
  let v9 = w(v8, 265, 113) in
  let v10 = w(v9, 266, 108) in
  let v11 = w(v10, 267, 105) in
  let v12 = w(v11, 268, 116) in
  let v13 = w(v12, 269, 101) in
  let v14 = w(v13, 270, 58) in
  let v15 = w(v14, 271, 47) in
  let v16 = w(v15, 272, 47) in
  let v17 = w(v16, 273, 100) in
  let v18 = w(v17, 274, 97) in
  let v19 = w(v18, 275, 116) in
  let v20 = w(v19, 276, 97) in
  let v21 = w(v20, 277, 46) in
  let v22 = w(v21, 278, 100) in
  let v23 = w(v22, 279, 98) in
  let v24 = w(v23, 280, 10) in
  v24;
fn load_c9(s:ints) -> ints =
  let v0 = w(s, 256, 114) in
  let v1 = w(v0, 257, 101) in
  let v2 = w(v1, 258, 100) in
  let v3 = w(v2, 259, 105) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 58) in
  let v6 = w(v5, 262, 32) in
  let v7 = w(v6, 263, 114) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 100) in
  let v10 = w(v9, 266, 105) in
  let v11 = w(v10, 267, 115) in
  let v12 = w(v11, 268, 58) in
  let v13 = w(v12, 269, 47) in
  let v14 = w(v13, 270, 47) in
  let v15 = w(v14, 271, 108) in
  let v16 = w(v15, 272, 111) in
  let v17 = w(v16, 273, 99) in
  let v18 = w(v17, 274, 97) in
  let v19 = w(v18, 275, 108) in
  let v20 = w(v19, 276, 104) in
  let v21 = w(v20, 277, 111) in
  let v22 = w(v21, 278, 115) in
  let v23 = w(v22, 279, 116) in
  let v24 = w(v23, 280, 58) in
  let v25 = w(v24, 281, 54) in
  let v26 = w(v25, 282, 51) in
  let v27 = w(v26, 283, 55) in
  let v28 = w(v27, 284, 57) in
  let v29 = w(v28, 285, 10) in
  v29;
fn load_c10(s:ints) -> ints =
  let v0 = w(s, 256, 108) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 103) in
  let v3 = w(v2, 259, 103) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 114) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 116) in
  let v9 = w(v8, 265, 114) in
  let v10 = w(v9, 266, 117) in
  let v11 = w(v10, 267, 101) in
  let v12 = w(v11, 268, 10) in
  v12;
fn load_c11(s:ints) -> ints =
  let v0 = w(s, 256, 116) in
  let v1 = w(v0, 257, 108) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 10) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 32) in
  let v7 = w(v6, 263, 101) in
  let v8 = w(v7, 264, 110) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 98) in
  let v11 = w(v10, 267, 108) in
  let v12 = w(v11, 268, 101) in
  let v13 = w(v12, 269, 100) in
  let v14 = w(v13, 270, 58) in
  let v15 = w(v14, 271, 32) in
  let v16 = w(v15, 272, 116) in
  let v17 = w(v16, 273, 114) in
  let v18 = w(v17, 274, 117) in
  let v19 = w(v18, 275, 101) in
  let v20 = w(v19, 276, 10) in
  v20;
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
  let v9 = w(v8, 265, 10) in
  let v10 = w(v9, 266, 104) in
  let v11 = w(v10, 267, 111) in
  let v12 = w(v11, 268, 115) in
  let v13 = w(v12, 269, 116) in
  let v14 = w(v13, 270, 58) in
  let v15 = w(v14, 271, 32) in
  let v16 = w(v15, 272, 48) in
  let v17 = w(v16, 273, 46) in
  let v18 = w(v17, 274, 48) in
  let v19 = w(v18, 275, 46) in
  let v20 = w(v19, 276, 48) in
  let v21 = w(v20, 277, 46) in
  let v22 = w(v21, 278, 48) in
  let v23 = w(v22, 279, 10) in
  let v24 = w(v23, 280, 112) in
  let v25 = w(v24, 281, 111) in
  let v26 = w(v25, 282, 114) in
  let v27 = w(v26, 283, 116) in
  let v28 = w(v27, 284, 58) in
  let v29 = w(v28, 285, 32) in
  let v30 = w(v29, 286, 56) in
  let v31 = w(v30, 287, 48) in
  let v32 = w(v31, 288, 56) in
  let v33 = w(v32, 289, 48) in
  let v34 = w(v33, 290, 10) in
  v34;
fn load_c13(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 112) in
  let v8 = w(v7, 264, 105) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 35) in
  let v11 = w(v10, 267, 32) in
  let v12 = w(v11, 268, 105) in
  let v13 = w(v12, 269, 110) in
  let v14 = w(v13, 270, 108) in
  let v15 = w(v14, 271, 105) in
  let v16 = w(v15, 272, 110) in
  let v17 = w(v16, 273, 101) in
  let v18 = w(v17, 274, 10) in
  let v19 = w(v18, 275, 112) in
  let v20 = w(v19, 276, 111) in
  let v21 = w(v20, 277, 114) in
  let v22 = w(v21, 278, 116) in
  let v23 = w(v22, 279, 58) in
  let v24 = w(v23, 280, 32) in
  let v25 = w(v24, 281, 52) in
  let v26 = w(v25, 282, 48) in
  let v27 = w(v26, 283, 48) in
  let v28 = w(v27, 284, 48) in
  let v29 = w(v28, 285, 10) in
  v29;
fn load_c14(s:ints) -> ints =
  let v0 = w(s, 256, 108) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 103) in
  let v3 = w(v2, 259, 103) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 114) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 102) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 108) in
  let v11 = w(v10, 267, 115) in
  let v12 = w(v11, 268, 101) in
  let v13 = w(v12, 269, 13) in
  let v14 = w(v13, 270, 10) in
  let v15 = w(v14, 271, 116) in
  let v16 = w(v15, 272, 108) in
  let v17 = w(v16, 273, 115) in
  let v18 = w(v17, 274, 58) in
  let v19 = w(v18, 275, 32) in
  let v20 = w(v19, 276, 102) in
  let v21 = w(v20, 277, 97) in
  let v22 = w(v21, 278, 108) in
  let v23 = w(v22, 279, 115) in
  let v24 = w(v23, 280, 101) in
  let v25 = w(v24, 281, 13) in
  let v26 = w(v25, 282, 10) in
  v26;
fn load_c15(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 97) in
  let v2 = w(v1, 258, 103) in
  let v3 = w(v2, 259, 105) in
  let v4 = w(v3, 260, 110) in
  let v5 = w(v4, 261, 97) in
  let v6 = w(v5, 262, 116) in
  let v7 = w(v6, 263, 101) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 10) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 32) in
  let v12 = w(v11, 268, 100) in
  let v13 = w(v12, 269, 101) in
  let v14 = w(v13, 270, 102) in
  let v15 = w(v14, 271, 97) in
  let v16 = w(v15, 272, 117) in
  let v17 = w(v16, 273, 108) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 50) in
  let v22 = w(v21, 278, 48) in
  let v23 = w(v22, 279, 10) in
  let v24 = w(v23, 280, 32) in
  let v25 = w(v24, 281, 32) in
  let v26 = w(v25, 282, 109) in
  let v27 = w(v26, 283, 97) in
  let v28 = w(v27, 284, 120) in
  let v29 = w(v28, 285, 58) in
  let v30 = w(v29, 286, 32) in
  let v31 = w(v30, 287, 49) in
  let v32 = w(v31, 288, 48) in
  let v33 = w(v32, 289, 48) in
  let v34 = w(v33, 290, 10) in
  v34;
fn load_c16(s:ints) -> ints =
  let v0 = w(s, 256, 10) in
  let v1 = w(v0, 257, 10) in
  let v2 = w(v1, 258, 35) in
  let v3 = w(v2, 259, 32) in
  let v4 = w(v3, 260, 104) in
  let v5 = w(v4, 261, 101) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 100) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 114) in
  let v10 = w(v9, 266, 10) in
  let v11 = w(v10, 267, 104) in
  let v12 = w(v11, 268, 111) in
  let v13 = w(v12, 269, 115) in
  let v14 = w(v13, 270, 116) in
  let v15 = w(v14, 271, 58) in
  let v16 = w(v15, 272, 32) in
  let v17 = w(v16, 273, 115) in
  let v18 = w(v17, 274, 118) in
  let v19 = w(v18, 275, 99) in
  let v20 = w(v19, 276, 10) in
  let v21 = w(v20, 277, 10) in
  let v22 = w(v21, 278, 112) in
  let v23 = w(v22, 279, 111) in
  let v24 = w(v23, 280, 114) in
  let v25 = w(v24, 281, 116) in
  let v26 = w(v25, 282, 58) in
  let v27 = w(v26, 283, 32) in
  let v28 = w(v27, 284, 53) in
  let v29 = w(v28, 285, 48) in
  let v30 = w(v29, 286, 48) in
  let v31 = w(v30, 287, 48) in
  let v32 = w(v31, 288, 10) in
  v32;
fn load_c17(s:ints) -> ints =
  let v0 = w(s, 256, 109) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 110) in
  let v3 = w(v2, 259, 103) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 100) in
  let v6 = w(v5, 262, 98) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 109) in
  let v10 = w(v9, 266, 111) in
  let v11 = w(v10, 267, 110) in
  let v12 = w(v11, 268, 103) in
  let v13 = w(v12, 269, 111) in
  let v14 = w(v13, 270, 10) in
  let v15 = w(v14, 271, 114) in
  let v16 = w(v15, 272, 101) in
  let v17 = w(v16, 273, 100) in
  let v18 = w(v17, 274, 105) in
  let v19 = w(v18, 275, 115) in
  let v20 = w(v19, 276, 58) in
  let v21 = w(v20, 277, 32) in
  let v22 = w(v21, 278, 114) in
  let v23 = w(v22, 279, 101) in
  let v24 = w(v23, 280, 100) in
  let v25 = w(v24, 281, 105) in
  let v26 = w(v25, 282, 115) in
  let v27 = w(v26, 283, 10) in
  v27;
fn load_c18(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 103) in
  let v5 = w(v4, 261, 114) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 115) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 112) in
  let v11 = w(v10, 267, 103) in
  let v12 = w(v11, 268, 10) in
  let v13 = w(v12, 269, 115) in
  let v14 = w(v13, 270, 113) in
  let v15 = w(v14, 271, 108) in
  let v16 = w(v15, 272, 105) in
  let v17 = w(v16, 273, 116) in
  let v18 = w(v17, 274, 101) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 115) in
  let v22 = w(v21, 278, 113) in
  let v23 = w(v22, 279, 10) in
  v23;
fn load_c19(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 104) in
  let v7 = w(v6, 263, 10) in
  let v8 = w(v7, 264, 112) in
  let v9 = w(v8, 265, 111) in
  let v10 = w(v9, 266, 114) in
  let v11 = w(v10, 267, 116) in
  let v12 = w(v11, 268, 58) in
  let v13 = w(v12, 269, 32) in
  let v14 = w(v13, 270, 51) in
  let v15 = w(v14, 271, 48) in
  let v16 = w(v15, 272, 48) in
  let v17 = w(v16, 273, 48) in
  let v18 = w(v17, 274, 10) in
  let v19 = w(v18, 275, 108) in
  let v20 = w(v19, 276, 111) in
  let v21 = w(v20, 277, 103) in
  let v22 = w(v21, 278, 103) in
  let v23 = w(v22, 279, 101) in
  let v24 = w(v23, 280, 114) in
  let v25 = w(v24, 281, 58) in
  let v26 = w(v25, 282, 32) in
  let v27 = w(v26, 283, 116) in
  let v28 = w(v27, 284, 114) in
  let v29 = w(v28, 285, 117) in
  let v30 = w(v29, 286, 101) in
  let v31 = w(v30, 287, 10) in
  let v32 = w(v31, 288, 116) in
  let v33 = w(v32, 289, 108) in
  let v34 = w(v33, 290, 115) in
  let v35 = w(v34, 291, 58) in
  let v36 = w(v35, 292, 32) in
  let v37 = w(v36, 293, 116) in
  let v38 = w(v37, 294, 114) in
  let v39 = w(v38, 295, 117) in
  let v40 = w(v39, 296, 101) in
  let v41 = w(v40, 297, 10) in
  v41;
fn load_c20(s:ints) -> ints = s;
fn load_c21(s:ints) -> ints =
  let v0 = w(s, 256, 10) in
  let v1 = w(v0, 257, 10) in
  v1;
fn load_c22(s:ints) -> ints =
  let v0 = w(s, 256, 35) in
  let v1 = w(v0, 257, 32) in
  let v2 = w(v1, 258, 111) in
  let v3 = w(v2, 259, 110) in
  let v4 = w(v3, 260, 108) in
  let v5 = w(v4, 261, 121) in
  let v6 = w(v5, 262, 32) in
  let v7 = w(v6, 263, 99) in
  let v8 = w(v7, 264, 111) in
  let v9 = w(v8, 265, 109) in
  let v10 = w(v9, 266, 109) in
  let v11 = w(v10, 267, 101) in
  let v12 = w(v11, 268, 110) in
  let v13 = w(v12, 269, 116) in
  let v14 = w(v13, 270, 10) in
  v14;
fn load_c23(s:ints) -> ints =
  let v0 = w(s, 256, 117) in
  let v1 = w(v0, 257, 110) in
  let v2 = w(v1, 258, 107) in
  let v3 = w(v2, 259, 110) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 119) in
  let v6 = w(v5, 262, 110) in
  let v7 = w(v6, 263, 75) in
  let v8 = w(v7, 264, 101) in
  let v9 = w(v8, 265, 121) in
  let v10 = w(v9, 266, 58) in
  let v11 = w(v10, 267, 32) in
  let v12 = w(v11, 268, 49) in
  let v13 = w(v12, 269, 10) in
  v13;
fn load_c24(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 10) in
  v4;
fn load_c25(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 10) in
  let v8 = w(v7, 264, 104) in
  let v9 = w(v8, 265, 111) in
  let v10 = w(v9, 266, 115) in
  let v11 = w(v10, 267, 116) in
  let v12 = w(v11, 268, 58) in
  let v13 = w(v12, 269, 32) in
  let v14 = w(v13, 270, 98) in
  let v15 = w(v14, 271, 10) in
  v15;
fn load_c26(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 49) in
  let v7 = w(v6, 263, 10) in
  let v8 = w(v7, 264, 112) in
  let v9 = w(v8, 265, 111) in
  let v10 = w(v9, 266, 114) in
  let v11 = w(v10, 267, 116) in
  let v12 = w(v11, 268, 58) in
  let v13 = w(v12, 269, 32) in
  let v14 = w(v13, 270, 50) in
  let v15 = w(v14, 271, 10) in
  v15;
fn load_c27(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 117) in
  let v2 = w(v1, 258, 98) in
  let v3 = w(v2, 259, 108) in
  let v4 = w(v3, 260, 105) in
  let v5 = w(v4, 261, 99) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 97) in
  let v9 = w(v8, 265, 10) in
  let v10 = w(v9, 266, 112) in
  let v11 = w(v10, 267, 117) in
  let v12 = w(v11, 268, 98) in
  let v13 = w(v12, 269, 108) in
  let v14 = w(v13, 270, 105) in
  let v15 = w(v14, 271, 99) in
  let v16 = w(v15, 272, 58) in
  let v17 = w(v16, 273, 32) in
  let v18 = w(v17, 274, 98) in
  let v19 = w(v18, 275, 10) in
  v19;
fn load_c28(s:ints) -> ints =
  let v0 = w(s, 256, 116) in
  let v1 = w(v0, 257, 108) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 58) in
  let v4 = w(v3, 260, 32) in
  let v5 = w(v4, 261, 49) in
  let v6 = w(v5, 262, 10) in
  let v7 = w(v6, 263, 116) in
  let v8 = w(v7, 264, 108) in
  let v9 = w(v8, 265, 115) in
  let v10 = w(v9, 266, 58) in
  let v11 = w(v10, 267, 32) in
  let v12 = w(v11, 268, 50) in
  let v13 = w(v12, 269, 10) in
  v13;
fn load_c29(s:ints) -> ints =
  let v0 = w(s, 256, 32) in
  let v1 = w(v0, 257, 32) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 58) in
  let v7 = w(v6, 263, 32) in
  let v8 = w(v7, 264, 97) in
  let v9 = w(v8, 265, 10) in
  v9;
fn load_c30(s:ints) -> ints =
  let v0 = w(s, 256, 9) in
  let v1 = w(v0, 257, 104) in
  let v2 = w(v1, 258, 111) in
  let v3 = w(v2, 259, 115) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 58) in
  let v6 = w(v5, 262, 32) in
  let v7 = w(v6, 263, 97) in
  let v8 = w(v7, 264, 10) in
  v8;
fn load_c31(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 9) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 10) in
  v7;
fn load_c32(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 1) in
  let v8 = w(v7, 264, 98) in
  let v9 = w(v8, 265, 10) in
  v9;
fn load_c33(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 7) in
  let v8 = w(v7, 264, 98) in
  let v9 = w(v8, 265, 10) in
  v9;
fn load_c34(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 127) in
  let v8 = w(v7, 264, 98) in
  let v9 = w(v8, 265, 10) in
  v9;
fn load_c35(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 13) in
  v7;
fn load_c36(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 13) in
  let v8 = w(v7, 264, 112) in
  let v9 = w(v8, 265, 111) in
  let v10 = w(v9, 266, 114) in
  let v11 = w(v10, 267, 116) in
  let v12 = w(v11, 268, 58) in
  let v13 = w(v12, 269, 32) in
  let v14 = w(v13, 270, 49) in
  let v15 = w(v14, 271, 10) in
  v15;
fn load_c37(s:ints) -> ints =
  let v0 = w(s, 256, 58) in
  let v1 = w(v0, 257, 32) in
  let v2 = w(v1, 258, 118) in
  let v3 = w(v2, 259, 97) in
  let v4 = w(v3, 260, 108) in
  let v5 = w(v4, 261, 117) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 10) in
  v7;
fn load_c38(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 33) in
  let v5 = w(v4, 261, 58) in
  let v6 = w(v5, 262, 32) in
  let v7 = w(v6, 263, 97) in
  let v8 = w(v7, 264, 10) in
  v8;
fn load_c39(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 46) in
  let v5 = w(v4, 261, 115) in
  let v6 = w(v5, 262, 117) in
  let v7 = w(v6, 263, 98) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 97) in
  let v11 = w(v10, 267, 10) in
  v11;
fn load_c40(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 10) in
  let v8 = w(v7, 264, 102) in
  let v9 = w(v8, 265, 111) in
  let v10 = w(v9, 266, 111) in
  let v11 = w(v10, 267, 58) in
  let v12 = w(v11, 268, 32) in
  let v13 = w(v12, 269, 98) in
  let v14 = w(v13, 270, 10) in
  v14;
fn load_c41(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 10) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 120) in
  let v11 = w(v10, 267, 58) in
  let v12 = w(v11, 268, 32) in
  let v13 = w(v12, 269, 49) in
  let v14 = w(v13, 270, 10) in
  let v15 = w(v14, 271, 9) in
  let v16 = w(v15, 272, 98) in
  let v17 = w(v16, 273, 97) in
  let v18 = w(v17, 274, 100) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 50) in
  let v22 = w(v21, 278, 10) in
  v22;
fn load_c42(s:ints) -> ints =
  let v0 = w(s, 256, 104) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 58) in
  let v5 = w(v4, 261, 32) in
  let v6 = w(v5, 262, 97) in
  let v7 = w(v6, 263, 10) in
  let v8 = w(v7, 264, 117) in
  let v9 = w(v8, 265, 110) in
  let v10 = w(v9, 266, 107) in
  let v11 = w(v10, 267, 110) in
  let v12 = w(v11, 268, 111) in
  let v13 = w(v12, 269, 119) in
  let v14 = w(v13, 270, 110) in
  let v15 = w(v14, 271, 58) in
  let v16 = w(v15, 272, 32) in
  let v17 = w(v16, 273, 49) in
  let v18 = w(v17, 274, 10) in
  v18;
fn load_c43(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 97) in
  let v2 = w(v1, 258, 103) in
  let v3 = w(v2, 259, 105) in
  let v4 = w(v3, 260, 110) in
  let v5 = w(v4, 261, 97) in
  let v6 = w(v5, 262, 116) in
  let v7 = w(v6, 263, 101) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 49) in
  let v11 = w(v10, 267, 10) in
  let v12 = w(v11, 268, 112) in
  let v13 = w(v12, 269, 97) in
  let v14 = w(v13, 270, 103) in
  let v15 = w(v14, 271, 105) in
  let v16 = w(v15, 272, 110) in
  let v17 = w(v16, 273, 97) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 101) in
  let v20 = w(v19, 276, 58) in
  let v21 = w(v20, 277, 32) in
  let v22 = w(v21, 278, 50) in
  let v23 = w(v22, 279, 10) in
  v23;
fn load_c44(s:ints) -> ints =
  let v0 = w(s, 256, 97) in
  let v1 = w(v0, 257, 117) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 104) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 110) in
  let v6 = w(v5, 262, 116) in
  let v7 = w(v6, 263, 105) in
  let v8 = w(v7, 264, 99) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 116) in
  let v11 = w(v10, 267, 105) in
  let v12 = w(v11, 268, 111) in
  let v13 = w(v12, 269, 110) in
  let v14 = w(v13, 270, 58) in
  let v15 = w(v14, 271, 32) in
  let v16 = w(v15, 272, 49) in
  let v17 = w(v16, 273, 10) in
  let v18 = w(v17, 274, 97) in
  let v19 = w(v18, 275, 117) in
  let v20 = w(v19, 276, 116) in
  let v21 = w(v20, 277, 104) in
  let v22 = w(v21, 278, 101) in
  let v23 = w(v22, 279, 110) in
  let v24 = w(v23, 280, 116) in
  let v25 = w(v24, 281, 105) in
  let v26 = w(v25, 282, 99) in
  let v27 = w(v26, 283, 97) in
  let v28 = w(v27, 284, 116) in
  let v29 = w(v28, 285, 105) in
  let v30 = w(v29, 286, 111) in
  let v31 = w(v30, 287, 110) in
  let v32 = w(v31, 288, 58) in
  let v33 = w(v32, 289, 32) in
  let v34 = w(v33, 290, 50) in
  let v35 = w(v34, 291, 10) in
  v35;
fn load_c45(s:ints) -> ints =
  let v0 = w(s, 256, 109) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 110) in
  let v3 = w(v2, 259, 103) in
  let v4 = w(v3, 260, 111) in
  let v5 = w(v4, 261, 100) in
  let v6 = w(v5, 262, 98) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 49) in
  let v10 = w(v9, 266, 10) in
  let v11 = w(v10, 267, 109) in
  let v12 = w(v11, 268, 111) in
  let v13 = w(v12, 269, 110) in
  let v14 = w(v13, 270, 103) in
  let v15 = w(v14, 271, 111) in
  let v16 = w(v15, 272, 100) in
  let v17 = w(v16, 273, 98) in
  let v18 = w(v17, 274, 58) in
  let v19 = w(v18, 275, 32) in
  let v20 = w(v19, 276, 50) in
  let v21 = w(v20, 277, 10) in
  v21;
fn load_c46(s:ints) -> ints =
  let v0 = w(s, 256, 112) in
  let v1 = w(v0, 257, 111) in
  let v2 = w(v1, 258, 115) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 103) in
  let v5 = w(v4, 261, 114) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 115) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 49) in
  let v11 = w(v10, 267, 10) in
  let v12 = w(v11, 268, 112) in
  let v13 = w(v12, 269, 111) in
  let v14 = w(v13, 270, 115) in
  let v15 = w(v14, 271, 116) in
  let v16 = w(v15, 272, 103) in
  let v17 = w(v16, 273, 114) in
  let v18 = w(v17, 274, 101) in
  let v19 = w(v18, 275, 115) in
  let v20 = w(v19, 276, 58) in
  let v21 = w(v20, 277, 32) in
  let v22 = w(v21, 278, 50) in
  let v23 = w(v22, 279, 10) in
  v23;
fn load_c47(s:ints) -> ints =
  let v0 = w(s, 256, 114) in
  let v1 = w(v0, 257, 101) in
  let v2 = w(v1, 258, 100) in
  let v3 = w(v2, 259, 105) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 58) in
  let v6 = w(v5, 262, 32) in
  let v7 = w(v6, 263, 49) in
  let v8 = w(v7, 264, 10) in
  let v9 = w(v8, 265, 114) in
  let v10 = w(v9, 266, 101) in
  let v11 = w(v10, 267, 100) in
  let v12 = w(v11, 268, 105) in
  let v13 = w(v12, 269, 115) in
  let v14 = w(v13, 270, 58) in
  let v15 = w(v14, 271, 32) in
  let v16 = w(v15, 272, 50) in
  let v17 = w(v16, 273, 10) in
  v17;

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in let r0 = run_case(l0, 0, 15, 1) in
  let l1 = load_c1(r0) in let r1 = run_case(l1, 1, 11, 1) in
  let l2 = load_c2(r1) in let r2 = run_case(l2, 2, 19, 1) in
  let l3 = load_c3(r2) in let r3 = run_case(l3, 3, 24, 1) in
  let l4 = load_c4(r3) in let r4 = run_case(l4, 4, 28, 1) in
  let l5 = load_c5(r4) in let r5 = run_case(l5, 5, 35, 1) in
  let l6 = load_c6(r5) in let r6 = run_case(l6, 6, 32, 1) in
  let l7 = load_c7(r6) in let r7 = run_case(l7, 7, 34, 1) in
  let l8 = load_c8(r7) in let r8 = run_case(l8, 8, 25, 1) in
  let l9 = load_c9(r8) in let r9 = run_case(l9, 9, 30, 1) in
  let l10 = load_c10(r9) in let r10 = run_case(l10, 10, 13, 1) in
  let l11 = load_c11(r10) in let r11 = run_case(l11, 11, 21, 1) in
  let l12 = load_c12(r11) in let r12 = run_case(l12, 12, 35, 1) in
  let l13 = load_c13(r12) in let r13 = run_case(l13, 13, 30, 1) in
  let l14 = load_c14(r13) in let r14 = run_case(l14, 14, 27, 1) in
  let l15 = load_c15(r14) in let r15 = run_case(l15, 15, 35, 1) in
  let l16 = load_c16(r15) in let r16 = run_case(l16, 16, 33, 1) in
  let l17 = load_c17(r16) in let r17 = run_case(l17, 17, 28, 1) in
  let l18 = load_c18(r17) in let r18 = run_case(l18, 18, 24, 1) in
  let l19 = load_c19(r18) in let r19 = run_case(l19, 19, 42, 1) in
  let l20 = load_c20(r19) in let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in let r22 = run_case(l22, 22, 15, 0) in
  let l23 = load_c23(r22) in let r23 = run_case(l23, 23, 14, 0) in
  let l24 = load_c24(r23) in let r24 = run_case(l24, 24, 5, 0) in
  let l25 = load_c25(r24) in let r25 = run_case(l25, 25, 16, 0) in
  let l26 = load_c26(r25) in let r26 = run_case(l26, 26, 16, 0) in
  let l27 = load_c27(r26) in let r27 = run_case(l27, 27, 20, 0) in
  let l28 = load_c28(r27) in let r28 = run_case(l28, 28, 14, 0) in
  let l29 = load_c29(r28) in let r29 = run_case(l29, 29, 10, 0) in
  let l30 = load_c30(r29) in let r30 = run_case(l30, 30, 9, 0) in
  let l31 = load_c31(r30) in let r31 = run_case(l31, 31, 8, 0) in
  let l32 = load_c32(r31) in let r32 = run_case(l32, 32, 10, 0) in
  let l33 = load_c33(r32) in let r33 = run_case(l33, 33, 10, 0) in
  let l34 = load_c34(r33) in let r34 = run_case(l34, 34, 10, 0) in
  let l35 = load_c35(r34) in let r35 = run_case(l35, 35, 8, 0) in
  let l36 = load_c36(r35) in let r36 = run_case(l36, 36, 16, 0) in
  let l37 = load_c37(r36) in let r37 = run_case(l37, 37, 8, 0) in
  let l38 = load_c38(r37) in let r38 = run_case(l38, 38, 9, 0) in
  let l39 = load_c39(r38) in let r39 = run_case(l39, 39, 12, 0) in
  let l40 = load_c40(r39) in let r40 = run_case(l40, 40, 15, 0) in
  let l41 = load_c41(r40) in let r41 = run_case(l41, 41, 23, 0) in
  let l42 = load_c42(r41) in let r42 = run_case(l42, 42, 19, 0) in
  let l43 = load_c43(r42) in let r43 = run_case(l43, 43, 24, 0) in
  let l44 = load_c44(r43) in let r44 = run_case(l44, 44, 36, 0) in
  let l45 = load_c45(r44) in let r45 = run_case(l45, 45, 22, 0) in
  let l46 = load_c46(r45) in let r46 = run_case(l46, 46, 24, 0) in
  let l47 = load_c47(r46) in let r47 = run_case(l47, 47, 18, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0, 0) in
  w(sc1, 61, 48);
