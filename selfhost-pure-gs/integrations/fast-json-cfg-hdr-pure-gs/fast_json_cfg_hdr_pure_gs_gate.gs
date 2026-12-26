// Fastify/Node JSON Server JSON Config Validator — Pure GS zero-libc ELF64
// Strict RFC 8259 JSON root object, 12-bit duplicate top-level key mask via staged pending slot.
// Allowlisted keys: host, port, logger, bodyLimit, keepAliveTimeout, connectionTimeout, requestTimeout, trustProxy, ignoreTrailingSlash, caseSensitive, https, http2

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 10 || b == 13) ? 1 : 0;
fn is_ctrl_in(b:int) -> int = (b < 32 || b >= 127) ? 1 : 0;
fn is_ctrl_out(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_hex(b:int) -> int = ((b >= 48 && b <= 57) || (b >= 65 && b <= 70) || (b >= 97 && b <= 102)) ? 1 : 0;
fn is_esc(b:int) -> int = (b == 34 || b == 92 || b == 47 || b == 98 || b == 102 || b == 110 || b == 114 || b == 116) ? 1 : 0;
fn is_delim(b:int) -> int = (is_ws(b) == 1 || b == 44 || b == 125 || b == 93) ? 1 : 0;

fn key_bit(kid:int) -> int =
  (kid == 0) ? 1 : (kid == 1) ? 2 : (kid == 2) ? 4 : (kid == 3) ? 8 :
  (kid == 4) ? 16 : (kid == 5) ? 32 : (kid == 6) ? 64 : (kid == 7) ? 128 :
  (kid == 8) ? 256 : (kid == 9) ? 512 : (kid == 10) ? 1024 : (kid == 11) ? 2048 : 0;

fn key_type(kid:int) -> int =
  (kid >= 0 && kid <= 11) ? 0 : 0;

fn eq_k4_0(s:ints) -> int = (r(s, 128) == 107 && r(s, 129) == 101 && r(s, 130) == 101 && r(s, 131) == 112 && r(s, 132) == 65 && r(s, 133) == 108 && r(s, 134) == 105 && r(s, 135) == 118) ? 1 : 0;
fn eq_k4_1(s:ints) -> int = (r(s, 136) == 101 && r(s, 137) == 84 && r(s, 138) == 105 && r(s, 139) == 109 && r(s, 140) == 101 && r(s, 141) == 111 && r(s, 142) == 117 && r(s, 143) == 116) ? 1 : 0;
fn eq_k5_0(s:ints) -> int = (r(s, 128) == 99 && r(s, 129) == 111 && r(s, 130) == 110 && r(s, 131) == 110 && r(s, 132) == 101 && r(s, 133) == 99 && r(s, 134) == 116 && r(s, 135) == 105) ? 1 : 0;
fn eq_k5_1(s:ints) -> int = (r(s, 136) == 111 && r(s, 137) == 110 && r(s, 138) == 84 && r(s, 139) == 105 && r(s, 140) == 109 && r(s, 141) == 101 && r(s, 142) == 111 && r(s, 143) == 117) ? 1 : 0;
fn eq_k5_2(s:ints) -> int = (r(s, 144) == 116) ? 1 : 0;
fn eq_k6_0(s:ints) -> int = (r(s, 128) == 114 && r(s, 129) == 101 && r(s, 130) == 113 && r(s, 131) == 117 && r(s, 132) == 101 && r(s, 133) == 115 && r(s, 134) == 116 && r(s, 135) == 84) ? 1 : 0;
fn eq_k6_1(s:ints) -> int = (r(s, 136) == 105 && r(s, 137) == 109 && r(s, 138) == 101 && r(s, 139) == 111 && r(s, 140) == 117 && r(s, 141) == 116) ? 1 : 0;
fn eq_k8_0(s:ints) -> int = (r(s, 128) == 105 && r(s, 129) == 103 && r(s, 130) == 110 && r(s, 131) == 111 && r(s, 132) == 114 && r(s, 133) == 101 && r(s, 134) == 84 && r(s, 135) == 114) ? 1 : 0;
fn eq_k8_1(s:ints) -> int = (r(s, 136) == 97 && r(s, 137) == 105 && r(s, 138) == 108 && r(s, 139) == 105 && r(s, 140) == 110 && r(s, 141) == 103 && r(s, 142) == 83 && r(s, 143) == 108) ? 1 : 0;
fn eq_k8_2(s:ints) -> int = (r(s, 144) == 97 && r(s, 145) == 115 && r(s, 146) == 104) ? 1 : 0;
fn eq_k9_0(s:ints) -> int = (r(s, 128) == 99 && r(s, 129) == 97 && r(s, 130) == 115 && r(s, 131) == 101 && r(s, 132) == 83 && r(s, 133) == 101 && r(s, 134) == 110 && r(s, 135) == 115) ? 1 : 0;
fn eq_k9_1(s:ints) -> int = (r(s, 136) == 105 && r(s, 137) == 116 && r(s, 138) == 105 && r(s, 139) == 118 && r(s, 140) == 101) ? 1 : 0;

fn match_key(s:ints, len:int) -> int =
  (len == 4 && r(s, 128) == 104 && r(s, 129) == 111 && r(s, 130) == 115 && r(s, 131) == 116) ? 0 :
  (len == 4 && r(s, 128) == 112 && r(s, 129) == 111 && r(s, 130) == 114 && r(s, 131) == 116) ? 1 :
  (len == 6 && r(s, 128) == 108 && r(s, 129) == 111 && r(s, 130) == 103 && r(s, 131) == 103 && r(s, 132) == 101 && r(s, 133) == 114) ? 2 :
  (len == 9 && r(s, 128) == 98 && r(s, 129) == 111 && r(s, 130) == 100 && r(s, 131) == 121 && r(s, 132) == 76 && r(s, 133) == 105 && r(s, 134) == 109 && r(s, 135) == 105 && r(s, 136) == 116) ? 3 :
  (len == 16 && eq_k4_0(s) == 1 && eq_k4_1(s) == 1) ? 4 :
  (len == 17 && eq_k5_0(s) == 1 && eq_k5_1(s) == 1 && eq_k5_2(s) == 1) ? 5 :
  (len == 14 && eq_k6_0(s) == 1 && eq_k6_1(s) == 1) ? 6 :
  (len == 10 && r(s, 128) == 116 && r(s, 129) == 114 && r(s, 130) == 117 && r(s, 131) == 115 && r(s, 132) == 116 && r(s, 133) == 80 && r(s, 134) == 114 && r(s, 135) == 111 && r(s, 136) == 120 && r(s, 137) == 121) ? 7 :
  (len == 19 && eq_k8_0(s) == 1 && eq_k8_1(s) == 1 && eq_k8_2(s) == 1) ? 8 :
  (len == 13 && eq_k9_0(s) == 1 && eq_k9_1(s) == 1) ? 9 :
  (len == 5 && r(s, 128) == 104 && r(s, 129) == 116 && r(s, 130) == 116 && r(s, 131) == 112 && r(s, 132) == 115) ? 10 :
  (len == 5 && r(s, 128) == 104 && r(s, 129) == 116 && r(s, 130) == 116 && r(s, 131) == 112 && r(s, 132) == 50) ? 11 : -1;

fn match_plat(s:ints, len:int) -> int = -1;

fn lit_char(kind:int, pos:int) -> int =
  kind == 1 ? (pos == 0 ? 116 : pos == 1 ? 114 : pos == 2 ? 117 : pos == 3 ? 101 : -1) :
  kind == 2 ? (pos == 0 ? 102 : pos == 1 ? 97 : pos == 2 ? 108 : pos == 3 ? 115 : pos == 4 ? 101 : -1) :
  kind == 3 ? (pos == 0 ? 110 : pos == 1 ? 117 : pos == 2 ? 108 : pos == 3 ? 108 : -1) :
  -1;

fn lit_len(kind:int) -> int =
  kind == 1 ? 4 : kind == 2 ? 5 : kind == 3 ? 4 : 0;

fn set_err(s:ints, code:int) -> ints = w(s, 71, code);

fn buf_push(s:ints, b:int) -> ints =
  let bl = r(s, 79) in
  bl >= 63 ? set_err(s, 21) :
  let s1 = w(s, 128 + bl, b) in
  w(s1, 79, bl + 1);

fn step_str_char(s:ints, b:int, next_state:int, mode:int) -> ints =
  let u = r(s, 77) in
  let esc = r(s, 76) in
  u > 0 ? (is_hex(b) == 1 ? w(s, 77, u - 1) : set_err(s, 31)) :
  esc == 1 ? (
    let s1 = w(s, 76, 0) in
    b == 117 ? w(s1, 77, 4) :
    is_esc(b) == 1 ? s1 : set_err(s1, 32)
  ) :
  is_ctrl_in(b) == 1 ? set_err(s, 33) :
  b == 92 ? w(s, 76, 1) :
  b == 34 ? (
    let s1 = w(s, 75, 0) in
    mode == 1 ? (
      let pid = match_plat(s1, r(s1, 79)) in
      pid < 0 ? set_err(s1, 34) : w(s1, 78, next_state)
    ) :
    mode == 2 ? (
      let kid = match_key(s1, r(s1, 79)) in
      kid < 0 ? set_err(s1, 35) :
      let bit = key_bit(kid) in
      let seen = r(s1, 73) in
      ((seen / bit) % 2) == 1 ? set_err(s1, 36) :
      let s2 = w(s1, 73, seen + bit) in
      let s3 = w(s2, 74, r(s2, 74) + 1) in
      let s4 = w(s3, 80, kid) in
      w(s4, 78, next_state)
    ) :
    w(s1, 78, next_state)
  ) :
  mode > 0 ? buf_push(s, b) : s;

fn pop_nest(s:ints) -> ints =
  let d = r(s, 72) in
  d <= 0 ? set_err(s, 41) :
  let nd = d - 1 in
  let s1 = w(s, 72, nd) in
  nd == 0 ? w(s1, 78, 5) : w(s1, 83, 3);

fn push_nest(s:ints, ctype:int) -> ints =
  let d = r(s, 72) in
  d >= 16 ? set_err(s, 42) :
  let s1 = w(s, 192 + d, ctype) in
  let s2 = w(s1, 72, d + 1) in
  let s3 = w(s2, 78, 10) in
  w(s3, 83, ctype == 1 ? 0 : 2);

fn step_nested_delim(s:ints, b:int) -> ints =
  let d = r(s, 72) in
  let top = r(s, 192 + d - 1) in
  b == 44 ? w(s, 83, top == 1 ? 4 : 5) :
  (b == 125 && top == 1) ? pop_nest(s) :
  (b == 93 && top == 2) ? pop_nest(s) :
  set_err(s, 43);

fn step_nested_val(s:ints, b:int) -> ints =
  b == 34 ? (let s1 = w(s, 75, 1) in w(s1, 83, 3)) :
  b == 123 ? push_nest(s, 1) :
  b == 91 ? push_nest(s, 2) :
  b == 116 ? (let s1 = w(s, 85, 1) in w(s1, 86, 1)) :
  b == 102 ? (let s1 = w(s, 85, 2) in w(s1, 86, 1)) :
  b == 110 ? (let s1 = w(s, 85, 3) in w(s1, 86, 1)) :
  b == 45 ? (let s1 = w(s, 84, 1) in let s2 = w(s1, 87, 0) in w(s2, 88, 1)) :
  is_digit(b) == 1 ? (let s1 = w(s, 84, 1) in let s2 = w(s1, 87, b == 48 ? 1 : 0) in w(s2, 88, 0)) :
  set_err(s, 44);

fn step_nested(s:ints, b:int) -> ints =
  let in_s = r(s, 75) in
  in_s == 1 ? step_str_char(s, b, 10, 0) :
  let nl = r(s, 85) in
  nl > 0 ? (
    let lp = r(s, 86) in
    let ex = lit_char(nl, lp) in
    ex == b ? (
      let s1 = w(s, 86, lp + 1) in
      lp + 1 == lit_len(nl) ? (let s2 = w(s1, 85, 0) in w(s2, 83, 3)) : s1
    ) : set_err(s, 45)
  ) :
  let in_n = r(s, 84) in
  in_n == 1 ? (
    let need = r(s, 88) in
    need == 1 ? (
      is_digit(b) == 1 ? (let s1 = w(s, 88, 0) in w(s1, 87, b == 48 ? 1 : 0)) : set_err(s, 46)
    ) :
    r(s, 87) == 1 && is_digit(b) == 1 ? set_err(s, 47) :
    is_digit(b) == 1 ? w(s, 87, 0) :
    is_delim(b) == 1 ? (
      let s1 = w(s, 84, 0) in
      let s2 = w(s1, 83, 3) in
      is_ws(b) == 1 ? s2 : step_nested_delim(s2, b)
    ) : set_err(s, 48)
  ) :
  is_ctrl_out(b) == 1 ? set_err(s, 49) :
  is_ws(b) == 1 ? s :
  let nd = r(s, 83) in
  nd == 0 ? (
    b == 125 ? pop_nest(s) :
    b == 34 ? (let s1 = w(s, 75, 1) in w(s1, 83, 1)) : set_err(s, 50)
  ) :
  nd == 1 ? (b == 58 ? w(s, 83, 2) : set_err(s, 51)) :
  nd == 2 ? (
    let d = r(s, 72) in
    let top = r(s, 192 + d - 1) in
    (b == 93 && top == 2) ? pop_nest(s) : step_nested_val(s, b)
  ) :
  nd == 3 ? step_nested_delim(s, b) :
  nd == 4 ? (b == 34 ? (let s1 = w(s, 75, 1) in w(s1, 83, 1)) : set_err(s, 52)) :
  nd == 5 ? (b == 93 ? set_err(s, 53) : step_nested_val(s, b)) :
  set_err(s, 54);

fn parse_step(s:ints, i:int) -> ints =
  r(s, 71) != 0 ? s :
  let b = r(s, 256 + i) in
  let st = r(s, 78) in
  st == 2 ? step_str_char(s, b, 3, 2) :
  st == 7 ? step_str_char(s, b, 5, 0) :
  st == 8 ? step_str_char(s, b, 5, 1) :
  st == 9 ? (
    let lk = r(s, 82) in
    let lp = r(s, 81) in
    lit_char(lk, lp) == b ? (
      let s1 = w(s, 81, lp + 1) in
      lp + 1 == lit_len(lk) ? w(s1, 78, 5) : s1
    ) : set_err(s, 12)
  ) :
  st == 10 ? step_nested(s, b) :
  is_ctrl_out(b) == 1 ? set_err(s, 13) :
  is_ws(b) == 1 ? s :
  st == 0 ? (b == 123 ? w(s, 78, 1) : set_err(s, 1)) :
  st == 1 ? (b == 34 ? (let s1 = w(s, 79, 0) in w(s1, 78, 2)) : set_err(s, 2)) :
  st == 3 ? (b == 58 ? w(s, 78, 4) : set_err(s, 3)) :
  st == 4 ? (
    let kt = key_type(r(s, 80)) in
    kt == 1 ? (b == 34 ? w(s, 78, 7) : set_err(s, 4)) :
    kt == 2 ? (
      b == 116 ? (let s1 = w(s, 82, 1) in let s2 = w(s1, 81, 1) in w(s2, 78, 9)) :
      b == 102 ? (let s1 = w(s, 82, 2) in let s2 = w(s1, 81, 1) in w(s2, 78, 9)) :
      set_err(s, 5)
    ) :
    kt == 3 ? (b == 123 ? push_nest(s, 1) : set_err(s, 6)) :
    kt == 4 ? (b == 91 ? push_nest(s, 2) : set_err(s, 7)) :
    kt == 5 ? (b == 34 ? (let s1 = w(s, 79, 0) in w(s1, 78, 8)) : set_err(s, 14)) :
    set_err(s, 8)
  ) :
  st == 5 ? (
    b == 44 ? w(s, 78, 1) :
    b == 125 ? w(s, 78, 6) : set_err(s, 9)
  ) :
  set_err(s, 10);

fn reset_state(s:ints, n:int) -> ints =
  let s0 = w(s, 70, n) in
  let s1 = w(s0, 71, 0) in
  let s2 = w(s1, 72, 0) in
  let s3 = w(s2, 73, 0) in
  let s4 = w(s3, 74, 0) in
  let s5 = w(s4, 75, 0) in
  let s6 = w(s5, 76, 0) in
  let s7 = w(s6, 77, 0) in
  let s8 = w(s7, 78, 0) in
  let s9 = w(s8, 79, 0) in
  let s10 = w(s9, 80, -1) in
  let s11 = w(s10, 81, 0) in
  let s12 = w(s11, 82, 0) in
  let s13 = w(s12, 83, 0) in
  let s14 = w(s13, 84, 0) in
  let s15 = w(s14, 85, 0) in
  let s16 = w(s15, 86, 0) in
  let s17 = w(s16, 87, 0) in
  w(s17, 88, 0);

fn run_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let s0 = reset_state(s, n) in
  let s1 = iterate(parse_step, n, s0) in
  let s2 = (r(s1, 71) == 0 && (r(s1, 75) != 0 || r(s1, 72) != 0 || r(s1, 78) != 6 || r(s1, 74) < 1)) ? set_err(s1, 11) : s1 in
  let got = (r(s2, 71) == 0) ? 1 : 0 in
  w(s2, idx, (got == exp) ? 1 : 0);

fn sum_step(s:ints, i:int) -> ints =
  w(s, 60, r(s, 60) + r(s, i));

fn load_c0(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 34) in
  let v10 = w(v9, 266, 49) in
  let v11 = w(v10, 267, 50) in
  let v12 = w(v11, 268, 55) in
  let v13 = w(v12, 269, 46) in
  let v14 = w(v13, 270, 48) in
  let v15 = w(v14, 271, 46) in
  let v16 = w(v15, 272, 48) in
  let v17 = w(v16, 273, 46) in
  let v18 = w(v17, 274, 49) in
  let v19 = w(v18, 275, 34) in
  let v20 = w(v19, 276, 125) in
  v20;
fn load_c1(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 112) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 114) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 51) in
  let v10 = w(v9, 266, 48) in
  let v11 = w(v10, 267, 48) in
  let v12 = w(v11, 268, 48) in
  let v13 = w(v12, 269, 125) in
  v13;
fn load_c2(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 108) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 103) in
  let v5 = w(v4, 261, 103) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 114) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 58) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 116) in
  let v12 = w(v11, 268, 114) in
  let v13 = w(v12, 269, 117) in
  let v14 = w(v13, 270, 101) in
  let v15 = w(v14, 271, 125) in
  v15;
fn load_c3(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 98) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 100) in
  let v5 = w(v4, 261, 121) in
  let v6 = w(v5, 262, 76) in
  let v7 = w(v6, 263, 105) in
  let v8 = w(v7, 264, 109) in
  let v9 = w(v8, 265, 105) in
  let v10 = w(v9, 266, 116) in
  let v11 = w(v10, 267, 34) in
  let v12 = w(v11, 268, 58) in
  let v13 = w(v12, 269, 32) in
  let v14 = w(v13, 270, 49) in
  let v15 = w(v14, 271, 48) in
  let v16 = w(v15, 272, 52) in
  let v17 = w(v16, 273, 56) in
  let v18 = w(v17, 274, 53) in
  let v19 = w(v18, 275, 55) in
  let v20 = w(v19, 276, 54) in
  let v21 = w(v20, 277, 125) in
  v21;
fn load_c4(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 107) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 112) in
  let v6 = w(v5, 262, 65) in
  let v7 = w(v6, 263, 108) in
  let v8 = w(v7, 264, 105) in
  let v9 = w(v8, 265, 118) in
  let v10 = w(v9, 266, 101) in
  let v11 = w(v10, 267, 84) in
  let v12 = w(v11, 268, 105) in
  let v13 = w(v12, 269, 109) in
  let v14 = w(v13, 270, 101) in
  let v15 = w(v14, 271, 111) in
  let v16 = w(v15, 272, 117) in
  let v17 = w(v16, 273, 116) in
  let v18 = w(v17, 274, 34) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 55) in
  let v22 = w(v21, 278, 50) in
  let v23 = w(v22, 279, 48) in
  let v24 = w(v23, 280, 48) in
  let v25 = w(v24, 281, 48) in
  let v26 = w(v25, 282, 125) in
  v26;
fn load_c5(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 99) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 110) in
  let v5 = w(v4, 261, 110) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 99) in
  let v8 = w(v7, 264, 116) in
  let v9 = w(v8, 265, 105) in
  let v10 = w(v9, 266, 111) in
  let v11 = w(v10, 267, 110) in
  let v12 = w(v11, 268, 84) in
  let v13 = w(v12, 269, 105) in
  let v14 = w(v13, 270, 109) in
  let v15 = w(v14, 271, 101) in
  let v16 = w(v15, 272, 111) in
  let v17 = w(v16, 273, 117) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 34) in
  let v20 = w(v19, 276, 58) in
  let v21 = w(v20, 277, 32) in
  let v22 = w(v21, 278, 49) in
  let v23 = w(v22, 279, 48) in
  let v24 = w(v23, 280, 48) in
  let v25 = w(v24, 281, 48) in
  let v26 = w(v25, 282, 48) in
  let v27 = w(v26, 283, 125) in
  v27;
fn load_c6(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 113) in
  let v5 = w(v4, 261, 117) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 115) in
  let v8 = w(v7, 264, 116) in
  let v9 = w(v8, 265, 84) in
  let v10 = w(v9, 266, 105) in
  let v11 = w(v10, 267, 109) in
  let v12 = w(v11, 268, 101) in
  let v13 = w(v12, 269, 111) in
  let v14 = w(v13, 270, 117) in
  let v15 = w(v14, 271, 116) in
  let v16 = w(v15, 272, 34) in
  let v17 = w(v16, 273, 58) in
  let v18 = w(v17, 274, 32) in
  let v19 = w(v18, 275, 51) in
  let v20 = w(v19, 276, 48) in
  let v21 = w(v20, 277, 48) in
  let v22 = w(v21, 278, 48) in
  let v23 = w(v22, 279, 48) in
  let v24 = w(v23, 280, 125) in
  v24;
fn load_c7(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 114) in
  let v4 = w(v3, 260, 117) in
  let v5 = w(v4, 261, 115) in
  let v6 = w(v5, 262, 116) in
  let v7 = w(v6, 263, 80) in
  let v8 = w(v7, 264, 114) in
  let v9 = w(v8, 265, 111) in
  let v10 = w(v9, 266, 120) in
  let v11 = w(v10, 267, 121) in
  let v12 = w(v11, 268, 34) in
  let v13 = w(v12, 269, 58) in
  let v14 = w(v13, 270, 32) in
  let v15 = w(v14, 271, 116) in
  let v16 = w(v15, 272, 114) in
  let v17 = w(v16, 273, 117) in
  let v18 = w(v17, 274, 101) in
  let v19 = w(v18, 275, 125) in
  v19;
fn load_c8(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 105) in
  let v3 = w(v2, 259, 103) in
  let v4 = w(v3, 260, 110) in
  let v5 = w(v4, 261, 111) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 101) in
  let v8 = w(v7, 264, 84) in
  let v9 = w(v8, 265, 114) in
  let v10 = w(v9, 266, 97) in
  let v11 = w(v10, 267, 105) in
  let v12 = w(v11, 268, 108) in
  let v13 = w(v12, 269, 105) in
  let v14 = w(v13, 270, 110) in
  let v15 = w(v14, 271, 103) in
  let v16 = w(v15, 272, 83) in
  let v17 = w(v16, 273, 108) in
  let v18 = w(v17, 274, 97) in
  let v19 = w(v18, 275, 115) in
  let v20 = w(v19, 276, 104) in
  let v21 = w(v20, 277, 34) in
  let v22 = w(v21, 278, 58) in
  let v23 = w(v22, 279, 32) in
  let v24 = w(v23, 280, 116) in
  let v25 = w(v24, 281, 114) in
  let v26 = w(v25, 282, 117) in
  let v27 = w(v26, 283, 101) in
  let v28 = w(v27, 284, 125) in
  v28;
fn load_c9(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 99) in
  let v3 = w(v2, 259, 97) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 101) in
  let v6 = w(v5, 262, 83) in
  let v7 = w(v6, 263, 101) in
  let v8 = w(v7, 264, 110) in
  let v9 = w(v8, 265, 115) in
  let v10 = w(v9, 266, 105) in
  let v11 = w(v10, 267, 116) in
  let v12 = w(v11, 268, 105) in
  let v13 = w(v12, 269, 118) in
  let v14 = w(v13, 270, 101) in
  let v15 = w(v14, 271, 34) in
  let v16 = w(v15, 272, 58) in
  let v17 = w(v16, 273, 32) in
  let v18 = w(v17, 274, 102) in
  let v19 = w(v18, 275, 97) in
  let v20 = w(v19, 276, 108) in
  let v21 = w(v20, 277, 115) in
  let v22 = w(v21, 278, 101) in
  let v23 = w(v22, 279, 125) in
  v23;
fn load_c10(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 112) in
  let v6 = w(v5, 262, 115) in
  let v7 = w(v6, 263, 34) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 123) in
  let v11 = w(v10, 267, 34) in
  let v12 = w(v11, 268, 107) in
  let v13 = w(v12, 269, 101) in
  let v14 = w(v13, 270, 121) in
  let v15 = w(v14, 271, 34) in
  let v16 = w(v15, 272, 58) in
  let v17 = w(v16, 273, 32) in
  let v18 = w(v17, 274, 34) in
  let v19 = w(v18, 275, 107) in
  let v20 = w(v19, 276, 46) in
  let v21 = w(v20, 277, 112) in
  let v22 = w(v21, 278, 101) in
  let v23 = w(v22, 279, 109) in
  let v24 = w(v23, 280, 34) in
  let v25 = w(v24, 281, 44) in
  let v26 = w(v25, 282, 32) in
  let v27 = w(v26, 283, 34) in
  let v28 = w(v27, 284, 99) in
  let v29 = w(v28, 285, 101) in
  let v30 = w(v29, 286, 114) in
  let v31 = w(v30, 287, 116) in
  let v32 = w(v31, 288, 34) in
  let v33 = w(v32, 289, 58) in
  let v34 = w(v33, 290, 32) in
  let v35 = w(v34, 291, 34) in
  let v36 = w(v35, 292, 99) in
  let v37 = w(v36, 293, 46) in
  let v38 = w(v37, 294, 112) in
  let v39 = w(v38, 295, 101) in
  let v40 = w(v39, 296, 109) in
  let v41 = w(v40, 297, 34) in
  let v42 = w(v41, 298, 125) in
  let v43 = w(v42, 299, 125) in
  v43;
fn load_c11(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 112) in
  let v6 = w(v5, 262, 50) in
  let v7 = w(v6, 263, 34) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 116) in
  let v11 = w(v10, 267, 114) in
  let v12 = w(v11, 268, 117) in
  let v13 = w(v12, 269, 101) in
  let v14 = w(v13, 270, 125) in
  v14;
fn load_c12(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 34) in
  let v10 = w(v9, 266, 48) in
  let v11 = w(v10, 267, 46) in
  let v12 = w(v11, 268, 48) in
  let v13 = w(v12, 269, 46) in
  let v14 = w(v13, 270, 48) in
  let v15 = w(v14, 271, 46) in
  let v16 = w(v15, 272, 48) in
  let v17 = w(v16, 273, 34) in
  let v18 = w(v17, 274, 44) in
  let v19 = w(v18, 275, 32) in
  let v20 = w(v19, 276, 34) in
  let v21 = w(v20, 277, 112) in
  let v22 = w(v21, 278, 111) in
  let v23 = w(v22, 279, 114) in
  let v24 = w(v23, 280, 116) in
  let v25 = w(v24, 281, 34) in
  let v26 = w(v25, 282, 58) in
  let v27 = w(v26, 283, 32) in
  let v28 = w(v27, 284, 56) in
  let v29 = w(v28, 285, 48) in
  let v30 = w(v29, 286, 56) in
  let v31 = w(v30, 287, 48) in
  let v32 = w(v31, 288, 125) in
  v32;
fn load_c13(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 108) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 103) in
  let v5 = w(v4, 261, 103) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 114) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 58) in
  let v10 = w(v9, 266, 32) in
  let v11 = w(v10, 267, 123) in
  let v12 = w(v11, 268, 34) in
  let v13 = w(v12, 269, 108) in
  let v14 = w(v13, 270, 101) in
  let v15 = w(v14, 271, 118) in
  let v16 = w(v15, 272, 101) in
  let v17 = w(v16, 273, 108) in
  let v18 = w(v17, 274, 34) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 34) in
  let v22 = w(v21, 278, 105) in
  let v23 = w(v22, 279, 110) in
  let v24 = w(v23, 280, 102) in
  let v25 = w(v24, 281, 111) in
  let v26 = w(v25, 282, 34) in
  let v27 = w(v26, 283, 125) in
  let v28 = w(v27, 284, 44) in
  let v29 = w(v28, 285, 32) in
  let v30 = w(v29, 286, 34) in
  let v31 = w(v30, 287, 98) in
  let v32 = w(v31, 288, 111) in
  let v33 = w(v32, 289, 100) in
  let v34 = w(v33, 290, 121) in
  let v35 = w(v34, 291, 76) in
  let v36 = w(v35, 292, 105) in
  let v37 = w(v36, 293, 109) in
  let v38 = w(v37, 294, 105) in
  let v39 = w(v38, 295, 116) in
  let v40 = w(v39, 296, 34) in
  let v41 = w(v40, 297, 58) in
  let v42 = w(v41, 298, 32) in
  let v43 = w(v42, 299, 53) in
  let v44 = w(v43, 300, 50) in
  let v45 = w(v44, 301, 52) in
  let v46 = w(v45, 302, 50) in
  let v47 = w(v46, 303, 56) in
  let v48 = w(v47, 304, 56) in
  let v49 = w(v48, 305, 125) in
  v49;
fn load_c14(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 107) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 101) in
  let v5 = w(v4, 261, 112) in
  let v6 = w(v5, 262, 65) in
  let v7 = w(v6, 263, 108) in
  let v8 = w(v7, 264, 105) in
  let v9 = w(v8, 265, 118) in
  let v10 = w(v9, 266, 101) in
  let v11 = w(v10, 267, 84) in
  let v12 = w(v11, 268, 105) in
  let v13 = w(v12, 269, 109) in
  let v14 = w(v13, 270, 101) in
  let v15 = w(v14, 271, 111) in
  let v16 = w(v15, 272, 117) in
  let v17 = w(v16, 273, 116) in
  let v18 = w(v17, 274, 34) in
  let v19 = w(v18, 275, 58) in
  let v20 = w(v19, 276, 32) in
  let v21 = w(v20, 277, 54) in
  let v22 = w(v21, 278, 48) in
  let v23 = w(v22, 279, 48) in
  let v24 = w(v23, 280, 48) in
  let v25 = w(v24, 281, 48) in
  let v26 = w(v25, 282, 44) in
  let v27 = w(v26, 283, 32) in
  let v28 = w(v27, 284, 34) in
  let v29 = w(v28, 285, 99) in
  let v30 = w(v29, 286, 111) in
  let v31 = w(v30, 287, 110) in
  let v32 = w(v31, 288, 110) in
  let v33 = w(v32, 289, 101) in
  let v34 = w(v33, 290, 99) in
  let v35 = w(v34, 291, 116) in
  let v36 = w(v35, 292, 105) in
  let v37 = w(v36, 293, 111) in
  let v38 = w(v37, 294, 110) in
  let v39 = w(v38, 295, 84) in
  let v40 = w(v39, 296, 105) in
  let v41 = w(v40, 297, 109) in
  let v42 = w(v41, 298, 101) in
  let v43 = w(v42, 299, 111) in
  let v44 = w(v43, 300, 117) in
  let v45 = w(v44, 301, 116) in
  let v46 = w(v45, 302, 34) in
  let v47 = w(v46, 303, 58) in
  let v48 = w(v47, 304, 32) in
  let v49 = w(v48, 305, 53) in
  let v50 = w(v49, 306, 48) in
  let v51 = w(v50, 307, 48) in
  let v52 = w(v51, 308, 48) in
  let v53 = w(v52, 309, 125) in
  v53;
fn load_c15(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 114) in
  let v3 = w(v2, 259, 101) in
  let v4 = w(v3, 260, 113) in
  let v5 = w(v4, 261, 117) in
  let v6 = w(v5, 262, 101) in
  let v7 = w(v6, 263, 115) in
  let v8 = w(v7, 264, 116) in
  let v9 = w(v8, 265, 84) in
  let v10 = w(v9, 266, 105) in
  let v11 = w(v10, 267, 109) in
  let v12 = w(v11, 268, 101) in
  let v13 = w(v12, 269, 111) in
  let v14 = w(v13, 270, 117) in
  let v15 = w(v14, 271, 116) in
  let v16 = w(v15, 272, 34) in
  let v17 = w(v16, 273, 58) in
  let v18 = w(v17, 274, 32) in
  let v19 = w(v18, 275, 49) in
  let v20 = w(v19, 276, 53) in
  let v21 = w(v20, 277, 48) in
  let v22 = w(v21, 278, 48) in
  let v23 = w(v22, 279, 48) in
  let v24 = w(v23, 280, 44) in
  let v25 = w(v24, 281, 32) in
  let v26 = w(v25, 282, 34) in
  let v27 = w(v26, 283, 116) in
  let v28 = w(v27, 284, 114) in
  let v29 = w(v28, 285, 117) in
  let v30 = w(v29, 286, 115) in
  let v31 = w(v30, 287, 116) in
  let v32 = w(v31, 288, 80) in
  let v33 = w(v32, 289, 114) in
  let v34 = w(v33, 290, 111) in
  let v35 = w(v34, 291, 120) in
  let v36 = w(v35, 292, 121) in
  let v37 = w(v36, 293, 34) in
  let v38 = w(v37, 294, 58) in
  let v39 = w(v38, 295, 32) in
  let v40 = w(v39, 296, 102) in
  let v41 = w(v40, 297, 97) in
  let v42 = w(v41, 298, 108) in
  let v43 = w(v42, 299, 115) in
  let v44 = w(v43, 300, 101) in
  let v45 = w(v44, 301, 125) in
  v45;
fn load_c16(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 105) in
  let v3 = w(v2, 259, 103) in
  let v4 = w(v3, 260, 110) in
  let v5 = w(v4, 261, 111) in
  let v6 = w(v5, 262, 114) in
  let v7 = w(v6, 263, 101) in
  let v8 = w(v7, 264, 84) in
  let v9 = w(v8, 265, 114) in
  let v10 = w(v9, 266, 97) in
  let v11 = w(v10, 267, 105) in
  let v12 = w(v11, 268, 108) in
  let v13 = w(v12, 269, 105) in
  let v14 = w(v13, 270, 110) in
  let v15 = w(v14, 271, 103) in
  let v16 = w(v15, 272, 83) in
  let v17 = w(v16, 273, 108) in
  let v18 = w(v17, 274, 97) in
  let v19 = w(v18, 275, 115) in
  let v20 = w(v19, 276, 104) in
  let v21 = w(v20, 277, 34) in
  let v22 = w(v21, 278, 58) in
  let v23 = w(v22, 279, 32) in
  let v24 = w(v23, 280, 102) in
  let v25 = w(v24, 281, 97) in
  let v26 = w(v25, 282, 108) in
  let v27 = w(v26, 283, 115) in
  let v28 = w(v27, 284, 101) in
  let v29 = w(v28, 285, 44) in
  let v30 = w(v29, 286, 32) in
  let v31 = w(v30, 287, 34) in
  let v32 = w(v31, 288, 99) in
  let v33 = w(v32, 289, 97) in
  let v34 = w(v33, 290, 115) in
  let v35 = w(v34, 291, 101) in
  let v36 = w(v35, 292, 83) in
  let v37 = w(v36, 293, 101) in
  let v38 = w(v37, 294, 110) in
  let v39 = w(v38, 295, 115) in
  let v40 = w(v39, 296, 105) in
  let v41 = w(v40, 297, 116) in
  let v42 = w(v41, 298, 105) in
  let v43 = w(v42, 299, 118) in
  let v44 = w(v43, 300, 101) in
  let v45 = w(v44, 301, 34) in
  let v46 = w(v45, 302, 58) in
  let v47 = w(v46, 303, 32) in
  let v48 = w(v47, 304, 116) in
  let v49 = w(v48, 305, 114) in
  let v50 = w(v49, 306, 117) in
  let v51 = w(v50, 307, 101) in
  let v52 = w(v51, 308, 125) in
  v52;
fn load_c17(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 112) in
  let v6 = w(v5, 262, 115) in
  let v7 = w(v6, 263, 34) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 32) in
  let v10 = w(v9, 266, 110) in
  let v11 = w(v10, 267, 117) in
  let v12 = w(v11, 268, 108) in
  let v13 = w(v12, 269, 108) in
  let v14 = w(v13, 270, 44) in
  let v15 = w(v14, 271, 32) in
  let v16 = w(v15, 272, 34) in
  let v17 = w(v16, 273, 104) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 116) in
  let v20 = w(v19, 276, 112) in
  let v21 = w(v20, 277, 50) in
  let v22 = w(v21, 278, 34) in
  let v23 = w(v22, 279, 58) in
  let v24 = w(v23, 280, 32) in
  let v25 = w(v24, 281, 102) in
  let v26 = w(v25, 282, 97) in
  let v27 = w(v26, 283, 108) in
  let v28 = w(v27, 284, 115) in
  let v29 = w(v28, 285, 101) in
  let v30 = w(v29, 286, 125) in
  v30;
fn load_c18(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 34) in
  let v10 = w(v9, 266, 58) in
  let v11 = w(v10, 267, 58) in
  let v12 = w(v11, 268, 34) in
  let v13 = w(v12, 269, 44) in
  let v14 = w(v13, 270, 32) in
  let v15 = w(v14, 271, 34) in
  let v16 = w(v15, 272, 112) in
  let v17 = w(v16, 273, 111) in
  let v18 = w(v17, 274, 114) in
  let v19 = w(v18, 275, 116) in
  let v20 = w(v19, 276, 34) in
  let v21 = w(v20, 277, 58) in
  let v22 = w(v21, 278, 32) in
  let v23 = w(v22, 279, 56) in
  let v24 = w(v23, 280, 52) in
  let v25 = w(v24, 281, 52) in
  let v26 = w(v25, 282, 51) in
  let v27 = w(v26, 283, 44) in
  let v28 = w(v27, 284, 32) in
  let v29 = w(v28, 285, 34) in
  let v30 = w(v29, 286, 104) in
  let v31 = w(v30, 287, 116) in
  let v32 = w(v31, 288, 116) in
  let v33 = w(v32, 289, 112) in
  let v34 = w(v33, 290, 50) in
  let v35 = w(v34, 291, 34) in
  let v36 = w(v35, 292, 58) in
  let v37 = w(v36, 293, 32) in
  let v38 = w(v37, 294, 116) in
  let v39 = w(v38, 295, 114) in
  let v40 = w(v39, 296, 117) in
  let v41 = w(v40, 297, 101) in
  let v42 = w(v41, 298, 125) in
  v42;
fn load_c19(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 32) in
  let v9 = w(v8, 265, 34) in
  let v10 = w(v9, 266, 108) in
  let v11 = w(v10, 267, 111) in
  let v12 = w(v11, 268, 99) in
  let v13 = w(v12, 269, 97) in
  let v14 = w(v13, 270, 108) in
  let v15 = w(v14, 271, 104) in
  let v16 = w(v15, 272, 111) in
  let v17 = w(v16, 273, 115) in
  let v18 = w(v17, 274, 116) in
  let v19 = w(v18, 275, 34) in
  let v20 = w(v19, 276, 44) in
  let v21 = w(v20, 277, 32) in
  let v22 = w(v21, 278, 34) in
  let v23 = w(v22, 279, 112) in
  let v24 = w(v23, 280, 111) in
  let v25 = w(v24, 281, 114) in
  let v26 = w(v25, 282, 116) in
  let v27 = w(v26, 283, 34) in
  let v28 = w(v27, 284, 58) in
  let v29 = w(v28, 285, 32) in
  let v30 = w(v29, 286, 52) in
  let v31 = w(v30, 287, 48) in
  let v32 = w(v31, 288, 48) in
  let v33 = w(v32, 289, 48) in
  let v34 = w(v33, 290, 44) in
  let v35 = w(v34, 291, 32) in
  let v36 = w(v35, 292, 34) in
  let v37 = w(v36, 293, 108) in
  let v38 = w(v37, 294, 111) in
  let v39 = w(v38, 295, 103) in
  let v40 = w(v39, 296, 103) in
  let v41 = w(v40, 297, 101) in
  let v42 = w(v41, 298, 114) in
  let v43 = w(v42, 299, 34) in
  let v44 = w(v43, 300, 58) in
  let v45 = w(v44, 301, 32) in
  let v46 = w(v45, 302, 102) in
  let v47 = w(v46, 303, 97) in
  let v48 = w(v47, 304, 108) in
  let v49 = w(v48, 305, 115) in
  let v50 = w(v49, 306, 101) in
  let v51 = w(v50, 307, 44) in
  let v52 = w(v51, 308, 32) in
  let v53 = w(v52, 309, 34) in
  let v54 = w(v53, 310, 116) in
  let v55 = w(v54, 311, 114) in
  let v56 = w(v55, 312, 117) in
  let v57 = w(v56, 313, 115) in
  let v58 = w(v57, 314, 116) in
  let v59 = w(v58, 315, 80) in
  let v60 = w(v59, 316, 114) in
  let v61 = w(v60, 317, 111) in
  let v62 = w(v61, 318, 120) in
  let v63 = w(v62, 319, 121) in
  let v64 = w(v63, 320, 34) in
  let v65 = w(v64, 321, 58) in
  let v66 = w(v65, 322, 32) in
  let v67 = w(v66, 323, 116) in
  let v68 = w(v67, 324, 114) in
  let v69 = w(v68, 325, 117) in
  let v70 = w(v69, 326, 101) in
  let v71 = w(v70, 327, 125) in
  v71;
fn load_c20(s:ints) -> ints = s;
fn load_c21(s:ints) -> ints =
  let v0 = w(s, 256, 91) in
  let v1 = w(v0, 257, 93) in
  v1;
fn load_c22(s:ints) -> ints =
  let v0 = w(s, 256, 110) in
  let v1 = w(v0, 257, 117) in
  let v2 = w(v1, 258, 108) in
  let v3 = w(v2, 259, 108) in
  v3;
fn load_c23(s:ints) -> ints =
  let v0 = w(s, 256, 116) in
  let v1 = w(v0, 257, 114) in
  let v2 = w(v1, 258, 117) in
  let v3 = w(v2, 259, 101) in
  v3;
fn load_c24(s:ints) -> ints =
  let v0 = w(s, 256, 49) in
  let v1 = w(v0, 257, 50) in
  let v2 = w(v1, 258, 51) in
  v2;
fn load_c25(s:ints) -> ints =
  let v0 = w(s, 256, 34) in
  let v1 = w(v0, 257, 115) in
  let v2 = w(v1, 258, 116) in
  let v3 = w(v2, 259, 114) in
  let v4 = w(v3, 260, 34) in
  v4;
fn load_c26(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 125) in
  v1;
fn load_c27(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 34) in
  let v11 = w(v10, 267, 44) in
  let v12 = w(v11, 268, 125) in
  v12;
fn load_c28(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 34) in
  let v11 = w(v10, 267, 44) in
  let v12 = w(v11, 268, 34) in
  let v13 = w(v12, 269, 104) in
  let v14 = w(v13, 270, 111) in
  let v15 = w(v14, 271, 115) in
  let v16 = w(v15, 272, 116) in
  let v17 = w(v16, 273, 34) in
  let v18 = w(v17, 274, 58) in
  let v19 = w(v18, 275, 34) in
  let v20 = w(v19, 276, 98) in
  let v21 = w(v20, 277, 34) in
  let v22 = w(v21, 278, 125) in
  v22;
fn load_c29(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 112) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 114) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 49) in
  let v9 = w(v8, 265, 44) in
  let v10 = w(v9, 266, 34) in
  let v11 = w(v10, 267, 112) in
  let v12 = w(v11, 268, 111) in
  let v13 = w(v12, 269, 114) in
  let v14 = w(v13, 270, 116) in
  let v15 = w(v14, 271, 34) in
  let v16 = w(v15, 272, 58) in
  let v17 = w(v16, 273, 50) in
  let v18 = w(v17, 274, 125) in
  v18;
fn load_c30(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 112) in
  let v6 = w(v5, 262, 50) in
  let v7 = w(v6, 263, 34) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 116) in
  let v10 = w(v9, 266, 114) in
  let v11 = w(v10, 267, 117) in
  let v12 = w(v11, 268, 101) in
  let v13 = w(v12, 269, 44) in
  let v14 = w(v13, 270, 34) in
  let v15 = w(v14, 271, 104) in
  let v16 = w(v15, 272, 116) in
  let v17 = w(v16, 273, 116) in
  let v18 = w(v17, 274, 112) in
  let v19 = w(v18, 275, 50) in
  let v20 = w(v19, 276, 34) in
  let v21 = w(v20, 277, 58) in
  let v22 = w(v21, 278, 102) in
  let v23 = w(v22, 279, 97) in
  let v24 = w(v23, 280, 108) in
  let v25 = w(v24, 281, 115) in
  let v26 = w(v25, 282, 101) in
  let v27 = w(v26, 283, 125) in
  v27;
fn load_c31(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 117) in
  let v3 = w(v2, 259, 110) in
  let v4 = w(v3, 260, 107) in
  let v5 = w(v4, 261, 110) in
  let v6 = w(v5, 262, 111) in
  let v7 = w(v6, 263, 119) in
  let v8 = w(v7, 264, 110) in
  let v9 = w(v8, 265, 75) in
  let v10 = w(v9, 266, 101) in
  let v11 = w(v10, 267, 121) in
  let v12 = w(v11, 268, 34) in
  let v13 = w(v12, 269, 58) in
  let v14 = w(v13, 270, 49) in
  let v15 = w(v14, 271, 125) in
  v15;
fn load_c32(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 104) in
  let v2 = w(v1, 258, 111) in
  let v3 = w(v2, 259, 115) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 58) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 97) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 125) in
  v9;
fn load_c33(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 1) in
  let v11 = w(v10, 267, 98) in
  let v12 = w(v11, 268, 34) in
  let v13 = w(v12, 269, 125) in
  v13;
fn load_c34(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 10) in
  let v11 = w(v10, 267, 98) in
  let v12 = w(v11, 268, 34) in
  let v13 = w(v12, 269, 125) in
  v13;
fn load_c35(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 9) in
  let v11 = w(v10, 267, 98) in
  let v12 = w(v11, 268, 34) in
  let v13 = w(v12, 269, 125) in
  v13;
fn load_c36(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 92) in
  let v11 = w(v10, 267, 120) in
  let v12 = w(v11, 268, 50) in
  let v13 = w(v12, 269, 48) in
  let v14 = w(v13, 270, 98) in
  let v15 = w(v14, 271, 34) in
  let v16 = w(v15, 272, 125) in
  v16;
fn load_c37(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 92) in
  let v11 = w(v10, 267, 117) in
  let v12 = w(v11, 268, 49) in
  let v13 = w(v12, 269, 50) in
  let v14 = w(v13, 270, 71) in
  let v15 = w(v14, 271, 52) in
  let v16 = w(v15, 272, 34) in
  let v17 = w(v16, 273, 125) in
  v17;
fn load_c38(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 112) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 114) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 48) in
  let v9 = w(v8, 265, 49) in
  let v10 = w(v9, 266, 125) in
  v10;
fn load_c39(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 112) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 114) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 49) in
  let v9 = w(v8, 265, 46) in
  let v10 = w(v9, 266, 125) in
  v10;
fn load_c40(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 112) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 114) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 46) in
  let v9 = w(v8, 265, 53) in
  let v10 = w(v9, 266, 125) in
  v10;
fn load_c41(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 112) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 114) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 49) in
  let v9 = w(v8, 265, 101) in
  let v10 = w(v9, 266, 125) in
  v10;
fn load_c42(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 112) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 114) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 78) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 78) in
  let v11 = w(v10, 267, 125) in
  v11;
fn load_c43(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 112) in
  let v6 = w(v5, 262, 115) in
  let v7 = w(v6, 263, 34) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 91) in
  let v10 = w(v9, 266, 49) in
  let v11 = w(v10, 267, 44) in
  let v12 = w(v11, 268, 50) in
  let v13 = w(v12, 269, 44) in
  let v14 = w(v13, 270, 93) in
  let v15 = w(v14, 271, 125) in
  v15;
fn load_c44(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 112) in
  let v6 = w(v5, 262, 115) in
  let v7 = w(v6, 263, 34) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 91) in
  let v10 = w(v9, 266, 49) in
  let v11 = w(v10, 267, 44) in
  let v12 = w(v11, 268, 50) in
  let v13 = w(v12, 269, 125) in
  v13;
fn load_c45(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 117) in
  let v10 = w(v9, 266, 110) in
  let v11 = w(v10, 267, 116) in
  let v12 = w(v11, 268, 101) in
  let v13 = w(v12, 269, 114) in
  let v14 = w(v13, 270, 109) in
  v14;
fn load_c46(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 111) in
  let v4 = w(v3, 260, 115) in
  let v5 = w(v4, 261, 116) in
  let v6 = w(v5, 262, 34) in
  let v7 = w(v6, 263, 58) in
  let v8 = w(v7, 264, 34) in
  let v9 = w(v8, 265, 97) in
  let v10 = w(v9, 266, 34) in
  let v11 = w(v10, 267, 125) in
  let v12 = w(v11, 268, 32) in
  let v13 = w(v12, 269, 120) in
  v13;
fn load_c47(s:ints) -> ints =
  let v0 = w(s, 256, 123) in
  let v1 = w(v0, 257, 34) in
  let v2 = w(v1, 258, 104) in
  let v3 = w(v2, 259, 116) in
  let v4 = w(v3, 260, 116) in
  let v5 = w(v4, 261, 112) in
  let v6 = w(v5, 262, 115) in
  let v7 = w(v6, 263, 34) in
  let v8 = w(v7, 264, 58) in
  let v9 = w(v8, 265, 91) in
  let v10 = w(v9, 266, 49) in
  let v11 = w(v10, 267, 44) in
  let v12 = w(v11, 268, 50) in
  let v13 = w(v12, 269, 44) in
  let v14 = w(v13, 270, 51) in
  let v15 = w(v14, 271, 44) in
  let v16 = w(v15, 272, 52) in
  let v17 = w(v16, 273, 44) in
  let v18 = w(v17, 274, 93) in
  let v19 = w(v18, 275, 125) in
  v19;

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in let r0 = run_case(l0, 0, 21, 1) in
  let l1 = load_c1(r0) in let r1 = run_case(l1, 1, 14, 1) in
  let l2 = load_c2(r1) in let r2 = run_case(l2, 2, 16, 1) in
  let l3 = load_c3(r2) in let r3 = run_case(l3, 3, 22, 1) in
  let l4 = load_c4(r3) in let r4 = run_case(l4, 4, 27, 1) in
  let l5 = load_c5(r4) in let r5 = run_case(l5, 5, 28, 1) in
  let l6 = load_c6(r5) in let r6 = run_case(l6, 6, 25, 1) in
  let l7 = load_c7(r6) in let r7 = run_case(l7, 7, 20, 1) in
  let l8 = load_c8(r7) in let r8 = run_case(l8, 8, 29, 1) in
  let l9 = load_c9(r8) in let r9 = run_case(l9, 9, 24, 1) in
  let l10 = load_c10(r9) in let r10 = run_case(l10, 10, 44, 1) in
  let l11 = load_c11(r10) in let r11 = run_case(l11, 11, 15, 1) in
  let l12 = load_c12(r11) in let r12 = run_case(l12, 12, 33, 1) in
  let l13 = load_c13(r12) in let r13 = run_case(l13, 13, 50, 1) in
  let l14 = load_c14(r13) in let r14 = run_case(l14, 14, 54, 1) in
  let l15 = load_c15(r14) in let r15 = run_case(l15, 15, 46, 1) in
  let l16 = load_c16(r15) in let r16 = run_case(l16, 16, 53, 1) in
  let l17 = load_c17(r16) in let r17 = run_case(l17, 17, 31, 1) in
  let l18 = load_c18(r17) in let r18 = run_case(l18, 18, 43, 1) in
  let l19 = load_c19(r18) in let r19 = run_case(l19, 19, 72, 1) in
  let l20 = load_c20(r19) in let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in let r22 = run_case(l22, 22, 4, 0) in
  let l23 = load_c23(r22) in let r23 = run_case(l23, 23, 4, 0) in
  let l24 = load_c24(r23) in let r24 = run_case(l24, 24, 3, 0) in
  let l25 = load_c25(r24) in let r25 = run_case(l25, 25, 5, 0) in
  let l26 = load_c26(r25) in let r26 = run_case(l26, 26, 2, 0) in
  let l27 = load_c27(r26) in let r27 = run_case(l27, 27, 13, 0) in
  let l28 = load_c28(r27) in let r28 = run_case(l28, 28, 23, 0) in
  let l29 = load_c29(r28) in let r29 = run_case(l29, 29, 19, 0) in
  let l30 = load_c30(r29) in let r30 = run_case(l30, 30, 28, 0) in
  let l31 = load_c31(r30) in let r31 = run_case(l31, 31, 16, 0) in
  let l32 = load_c32(r31) in let r32 = run_case(l32, 32, 10, 0) in
  let l33 = load_c33(r32) in let r33 = run_case(l33, 33, 14, 0) in
  let l34 = load_c34(r33) in let r34 = run_case(l34, 34, 14, 0) in
  let l35 = load_c35(r34) in let r35 = run_case(l35, 35, 14, 0) in
  let l36 = load_c36(r35) in let r36 = run_case(l36, 36, 17, 0) in
  let l37 = load_c37(r36) in let r37 = run_case(l37, 37, 18, 0) in
  let l38 = load_c38(r37) in let r38 = run_case(l38, 38, 11, 0) in
  let l39 = load_c39(r38) in let r39 = run_case(l39, 39, 11, 0) in
  let l40 = load_c40(r39) in let r40 = run_case(l40, 40, 11, 0) in
  let l41 = load_c41(r40) in let r41 = run_case(l41, 41, 11, 0) in
  let l42 = load_c42(r41) in let r42 = run_case(l42, 42, 12, 0) in
  let l43 = load_c43(r42) in let r43 = run_case(l43, 43, 16, 0) in
  let l44 = load_c44(r43) in let r44 = run_case(l44, 44, 14, 0) in
  let l45 = load_c45(r44) in let r45 = run_case(l45, 45, 15, 0) in
  let l46 = load_c46(r45) in let r46 = run_case(l46, 46, 14, 0) in
  let l47 = load_c47(r46) in let r47 = run_case(l47, 47, 20, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
