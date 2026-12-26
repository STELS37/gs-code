// FeathersJS Config JSON Validator — Pure GS zero-libc ELF64
// Strict RFC 8259 JSON root object, 12-bit duplicate top-level key mask via staged pending slot.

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

fn eq_auth_a(s:ints) -> int = (r(s, 128) == 97 && r(s, 129) == 117 && r(s, 130) == 116 && r(s, 131) == 104 && r(s, 132) == 101 && r(s, 133) == 110 && r(s, 134) == 116 && r(s, 135) == 105) ? 1 : 0;
fn eq_auth_b(s:ints) -> int = (r(s, 136) == 99 && r(s, 137) == 97 && r(s, 138) == 116 && r(s, 139) == 105 && r(s, 140) == 111 && r(s, 141) == 110) ? 1 : 0;

fn match_key(s:ints, len:int) -> int =
  (len == 7 && r(s, 128) == 36 && r(s, 129) == 115 && r(s, 130) == 99 && r(s, 131) == 104 && r(s, 132) == 101 && r(s, 133) == 109 && r(s, 134) == 97) ? 0 :
  (len == 4 && r(s, 128) == 104 && r(s, 129) == 111 && r(s, 130) == 115 && r(s, 131) == 116) ? 1 :
  (len == 4 && r(s, 128) == 112 && r(s, 129) == 111 && r(s, 130) == 114 && r(s, 131) == 116) ? 2 :
  (len == 6 && r(s, 128) == 112 && r(s, 129) == 117 && r(s, 130) == 98 && r(s, 131) == 108 && r(s, 132) == 105 && r(s, 133) == 99) ? 3 :
  (len == 8 && r(s, 128) == 112 && r(s, 129) == 97 && r(s, 130) == 103 && r(s, 131) == 105 && r(s, 132) == 110 && r(s, 133) == 97 && r(s, 134) == 116 && r(s, 135) == 101) ? 4 :
  (len == 7 && r(s, 128) == 111 && r(s, 129) == 114 && r(s, 130) == 105 && r(s, 131) == 103 && r(s, 132) == 105 && r(s, 133) == 110 && r(s, 134) == 115) ? 5 :
  (len == 14 && eq_auth_a(s) == 1 && eq_auth_b(s) == 1) ? 6 :
  (len == 7 && r(s, 128) == 109 && r(s, 129) == 111 && r(s, 130) == 110 && r(s, 131) == 103 && r(s, 132) == 111 && r(s, 133) == 100 && r(s, 134) == 98) ? 7 :
  (len == 8 && r(s, 128) == 112 && r(s, 129) == 111 && r(s, 130) == 115 && r(s, 131) == 116 && r(s, 132) == 103 && r(s, 133) == 114 && r(s, 134) == 101 && r(s, 135) == 115) ? 8 :
  (len == 6 && r(s, 128) == 115 && r(s, 129) == 113 && r(s, 130) == 108 && r(s, 131) == 105 && r(s, 132) == 116 && r(s, 133) == 101) ? 9 :
  (len == 5 && r(s, 128) == 114 && r(s, 129) == 101 && r(s, 130) == 100 && r(s, 131) == 105 && r(s, 132) == 115) ? 10 :
  (len == 6 && r(s, 128) == 108 && r(s, 129) == 111 && r(s, 130) == 103 && r(s, 131) == 103 && r(s, 132) == 101 && r(s, 133) == 114) ? 11 :
  -1;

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
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 104) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 115) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 108) in
  let t10 = w(s, 266, 111) in
  let t11 = w(s, 267, 99) in
  let t12 = w(s, 268, 97) in
  let t13 = w(s, 269, 108) in
  let t14 = w(s, 270, 104) in
  let t15 = w(s, 271, 111) in
  let t16 = w(s, 272, 115) in
  let t17 = w(s, 273, 116) in
  let t18 = w(s, 274, 34) in
  let t19 = w(s, 275, 44) in
  let t20 = w(s, 276, 34) in
  let t21 = w(s, 277, 112) in
  let t22 = w(s, 278, 111) in
  let t23 = w(s, 279, 114) in
  let t24 = w(s, 280, 116) in
  let t25 = w(s, 281, 34) in
  let t26 = w(s, 282, 58) in
  let t27 = w(s, 283, 51) in
  let t28 = w(s, 284, 48) in
  let t29 = w(s, 285, 51) in
  let t30 = w(s, 286, 48) in
  let t31 = w(s, 287, 125) in
  t31;
fn load_c1(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 117) in
  let t4 = w(s, 260, 98) in
  let t5 = w(s, 261, 108) in
  let t6 = w(s, 262, 105) in
  let t7 = w(s, 263, 99) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 58) in
  let t10 = w(s, 266, 34) in
  let t11 = w(s, 267, 46) in
  let t12 = w(s, 268, 46) in
  let t13 = w(s, 269, 47) in
  let t14 = w(s, 270, 112) in
  let t15 = w(s, 271, 117) in
  let t16 = w(s, 272, 98) in
  let t17 = w(s, 273, 108) in
  let t18 = w(s, 274, 105) in
  let t19 = w(s, 275, 99) in
  let t20 = w(s, 276, 47) in
  let t21 = w(s, 277, 34) in
  let t22 = w(s, 278, 125) in
  t22;
fn load_c2(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 36) in
  let t3 = w(s, 259, 115) in
  let t4 = w(s, 260, 99) in
  let t5 = w(s, 261, 104) in
  let t6 = w(s, 262, 101) in
  let t7 = w(s, 263, 109) in
  let t8 = w(s, 264, 97) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 58) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 104) in
  let t13 = w(s, 269, 116) in
  let t14 = w(s, 270, 116) in
  let t15 = w(s, 271, 112) in
  let t16 = w(s, 272, 115) in
  let t17 = w(s, 273, 58) in
  let t18 = w(s, 274, 47) in
  let t19 = w(s, 275, 47) in
  let t20 = w(s, 276, 101) in
  let t21 = w(s, 277, 120) in
  let t22 = w(s, 278, 97) in
  let t23 = w(s, 279, 109) in
  let t24 = w(s, 280, 112) in
  let t25 = w(s, 281, 108) in
  let t26 = w(s, 282, 101) in
  let t27 = w(s, 283, 46) in
  let t28 = w(s, 284, 99) in
  let t29 = w(s, 285, 111) in
  let t30 = w(s, 286, 109) in
  let t31 = w(s, 287, 47) in
  let t32 = w(s, 288, 102) in
  let t33 = w(s, 289, 101) in
  let t34 = w(s, 290, 97) in
  let t35 = w(s, 291, 116) in
  let t36 = w(s, 292, 104) in
  let t37 = w(s, 293, 101) in
  let t38 = w(s, 294, 114) in
  let t39 = w(s, 295, 115) in
  let t40 = w(s, 296, 46) in
  let t41 = w(s, 297, 106) in
  let t42 = w(s, 298, 115) in
  let t43 = w(s, 299, 111) in
  let t44 = w(s, 300, 110) in
  let t45 = w(s, 301, 34) in
  let t46 = w(s, 302, 44) in
  let t47 = w(s, 303, 34) in
  let t48 = w(s, 304, 112) in
  let t49 = w(s, 305, 111) in
  let t50 = w(s, 306, 114) in
  let t51 = w(s, 307, 116) in
  let t52 = w(s, 308, 34) in
  let t53 = w(s, 309, 58) in
  let t54 = w(s, 310, 51) in
  let t55 = w(s, 311, 48) in
  let t56 = w(s, 312, 51) in
  let t57 = w(s, 313, 48) in
  let t58 = w(s, 314, 125) in
  t58;
fn load_c3(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 97) in
  let t4 = w(s, 260, 103) in
  let t5 = w(s, 261, 105) in
  let t6 = w(s, 262, 110) in
  let t7 = w(s, 263, 97) in
  let t8 = w(s, 264, 116) in
  let t9 = w(s, 265, 101) in
  let t10 = w(s, 266, 34) in
  let t11 = w(s, 267, 58) in
  let t12 = w(s, 268, 123) in
  let t13 = w(s, 269, 34) in
  let t14 = w(s, 270, 100) in
  let t15 = w(s, 271, 101) in
  let t16 = w(s, 272, 102) in
  let t17 = w(s, 273, 97) in
  let t18 = w(s, 274, 117) in
  let t19 = w(s, 275, 108) in
  let t20 = w(s, 276, 116) in
  let t21 = w(s, 277, 34) in
  let t22 = w(s, 278, 58) in
  let t23 = w(s, 279, 49) in
  let t24 = w(s, 280, 48) in
  let t25 = w(s, 281, 44) in
  let t26 = w(s, 282, 34) in
  let t27 = w(s, 283, 109) in
  let t28 = w(s, 284, 97) in
  let t29 = w(s, 285, 120) in
  let t30 = w(s, 286, 34) in
  let t31 = w(s, 287, 58) in
  let t32 = w(s, 288, 53) in
  let t33 = w(s, 289, 48) in
  let t34 = w(s, 290, 125) in
  let t35 = w(s, 291, 125) in
  t35;
fn load_c4(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 111) in
  let t3 = w(s, 259, 114) in
  let t4 = w(s, 260, 105) in
  let t5 = w(s, 261, 103) in
  let t6 = w(s, 262, 105) in
  let t7 = w(s, 263, 110) in
  let t8 = w(s, 264, 115) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 58) in
  let t11 = w(s, 267, 91) in
  let t12 = w(s, 268, 34) in
  let t13 = w(s, 269, 104) in
  let t14 = w(s, 270, 116) in
  let t15 = w(s, 271, 116) in
  let t16 = w(s, 272, 112) in
  let t17 = w(s, 273, 58) in
  let t18 = w(s, 274, 47) in
  let t19 = w(s, 275, 47) in
  let t20 = w(s, 276, 108) in
  let t21 = w(s, 277, 111) in
  let t22 = w(s, 278, 99) in
  let t23 = w(s, 279, 97) in
  let t24 = w(s, 280, 108) in
  let t25 = w(s, 281, 104) in
  let t26 = w(s, 282, 111) in
  let t27 = w(s, 283, 115) in
  let t28 = w(s, 284, 116) in
  let t29 = w(s, 285, 58) in
  let t30 = w(s, 286, 51) in
  let t31 = w(s, 287, 48) in
  let t32 = w(s, 288, 51) in
  let t33 = w(s, 289, 48) in
  let t34 = w(s, 290, 34) in
  let t35 = w(s, 291, 93) in
  let t36 = w(s, 292, 125) in
  t36;
fn load_c5(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 97) in
  let t3 = w(s, 259, 117) in
  let t4 = w(s, 260, 116) in
  let t5 = w(s, 261, 104) in
  let t6 = w(s, 262, 101) in
  let t7 = w(s, 263, 110) in
  let t8 = w(s, 264, 116) in
  let t9 = w(s, 265, 105) in
  let t10 = w(s, 266, 99) in
  let t11 = w(s, 267, 97) in
  let t12 = w(s, 268, 116) in
  let t13 = w(s, 269, 105) in
  let t14 = w(s, 270, 111) in
  let t15 = w(s, 271, 110) in
  let t16 = w(s, 272, 34) in
  let t17 = w(s, 273, 58) in
  let t18 = w(s, 274, 123) in
  let t19 = w(s, 275, 34) in
  let t20 = w(s, 276, 101) in
  let t21 = w(s, 277, 110) in
  let t22 = w(s, 278, 116) in
  let t23 = w(s, 279, 105) in
  let t24 = w(s, 280, 116) in
  let t25 = w(s, 281, 121) in
  let t26 = w(s, 282, 34) in
  let t27 = w(s, 283, 58) in
  let t28 = w(s, 284, 34) in
  let t29 = w(s, 285, 117) in
  let t30 = w(s, 286, 115) in
  let t31 = w(s, 287, 101) in
  let t32 = w(s, 288, 114) in
  let t33 = w(s, 289, 34) in
  let t34 = w(s, 290, 44) in
  let t35 = w(s, 291, 34) in
  let t36 = w(s, 292, 115) in
  let t37 = w(s, 293, 101) in
  let t38 = w(s, 294, 114) in
  let t39 = w(s, 295, 118) in
  let t40 = w(s, 296, 105) in
  let t41 = w(s, 297, 99) in
  let t42 = w(s, 298, 101) in
  let t43 = w(s, 299, 34) in
  let t44 = w(s, 300, 58) in
  let t45 = w(s, 301, 34) in
  let t46 = w(s, 302, 117) in
  let t47 = w(s, 303, 115) in
  let t48 = w(s, 304, 101) in
  let t49 = w(s, 305, 114) in
  let t50 = w(s, 306, 115) in
  let t51 = w(s, 307, 34) in
  let t52 = w(s, 308, 125) in
  let t53 = w(s, 309, 125) in
  t53;
fn load_c6(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 109) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 110) in
  let t5 = w(s, 261, 103) in
  let t6 = w(s, 262, 111) in
  let t7 = w(s, 263, 100) in
  let t8 = w(s, 264, 98) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 58) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 109) in
  let t13 = w(s, 269, 111) in
  let t14 = w(s, 270, 110) in
  let t15 = w(s, 271, 103) in
  let t16 = w(s, 272, 111) in
  let t17 = w(s, 273, 100) in
  let t18 = w(s, 274, 98) in
  let t19 = w(s, 275, 58) in
  let t20 = w(s, 276, 47) in
  let t21 = w(s, 277, 47) in
  let t22 = w(s, 278, 108) in
  let t23 = w(s, 279, 111) in
  let t24 = w(s, 280, 99) in
  let t25 = w(s, 281, 97) in
  let t26 = w(s, 282, 108) in
  let t27 = w(s, 283, 104) in
  let t28 = w(s, 284, 111) in
  let t29 = w(s, 285, 115) in
  let t30 = w(s, 286, 116) in
  let t31 = w(s, 287, 58) in
  let t32 = w(s, 288, 50) in
  let t33 = w(s, 289, 55) in
  let t34 = w(s, 290, 48) in
  let t35 = w(s, 291, 49) in
  let t36 = w(s, 292, 55) in
  let t37 = w(s, 293, 47) in
  let t38 = w(s, 294, 97) in
  let t39 = w(s, 295, 112) in
  let t40 = w(s, 296, 112) in
  let t41 = w(s, 297, 34) in
  let t42 = w(s, 298, 125) in
  t42;
fn load_c7(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 115) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 103) in
  let t7 = w(s, 263, 114) in
  let t8 = w(s, 264, 101) in
  let t9 = w(s, 265, 115) in
  let t10 = w(s, 266, 34) in
  let t11 = w(s, 267, 58) in
  let t12 = w(s, 268, 34) in
  let t13 = w(s, 269, 112) in
  let t14 = w(s, 270, 111) in
  let t15 = w(s, 271, 115) in
  let t16 = w(s, 272, 116) in
  let t17 = w(s, 273, 103) in
  let t18 = w(s, 274, 114) in
  let t19 = w(s, 275, 101) in
  let t20 = w(s, 276, 115) in
  let t21 = w(s, 277, 58) in
  let t22 = w(s, 278, 47) in
  let t23 = w(s, 279, 47) in
  let t24 = w(s, 280, 108) in
  let t25 = w(s, 281, 111) in
  let t26 = w(s, 282, 99) in
  let t27 = w(s, 283, 97) in
  let t28 = w(s, 284, 108) in
  let t29 = w(s, 285, 104) in
  let t30 = w(s, 286, 111) in
  let t31 = w(s, 287, 115) in
  let t32 = w(s, 288, 116) in
  let t33 = w(s, 289, 58) in
  let t34 = w(s, 290, 53) in
  let t35 = w(s, 291, 52) in
  let t36 = w(s, 292, 51) in
  let t37 = w(s, 293, 50) in
  let t38 = w(s, 294, 47) in
  let t39 = w(s, 295, 97) in
  let t40 = w(s, 296, 112) in
  let t41 = w(s, 297, 112) in
  let t42 = w(s, 298, 34) in
  let t43 = w(s, 299, 125) in
  t43;
fn load_c8(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 115) in
  let t3 = w(s, 259, 113) in
  let t4 = w(s, 260, 108) in
  let t5 = w(s, 261, 105) in
  let t6 = w(s, 262, 116) in
  let t7 = w(s, 263, 101) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 58) in
  let t10 = w(s, 266, 123) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 99) in
  let t13 = w(s, 269, 108) in
  let t14 = w(s, 270, 105) in
  let t15 = w(s, 271, 101) in
  let t16 = w(s, 272, 110) in
  let t17 = w(s, 273, 116) in
  let t18 = w(s, 274, 34) in
  let t19 = w(s, 275, 58) in
  let t20 = w(s, 276, 34) in
  let t21 = w(s, 277, 115) in
  let t22 = w(s, 278, 113) in
  let t23 = w(s, 279, 108) in
  let t24 = w(s, 280, 105) in
  let t25 = w(s, 281, 116) in
  let t26 = w(s, 282, 101) in
  let t27 = w(s, 283, 51) in
  let t28 = w(s, 284, 34) in
  let t29 = w(s, 285, 44) in
  let t30 = w(s, 286, 34) in
  let t31 = w(s, 287, 99) in
  let t32 = w(s, 288, 111) in
  let t33 = w(s, 289, 110) in
  let t34 = w(s, 290, 110) in
  let t35 = w(s, 291, 101) in
  let t36 = w(s, 292, 99) in
  let t37 = w(s, 293, 116) in
  let t38 = w(s, 294, 105) in
  let t39 = w(s, 295, 111) in
  let t40 = w(s, 296, 110) in
  let t41 = w(s, 297, 34) in
  let t42 = w(s, 298, 58) in
  let t43 = w(s, 299, 123) in
  let t44 = w(s, 300, 34) in
  let t45 = w(s, 301, 102) in
  let t46 = w(s, 302, 105) in
  let t47 = w(s, 303, 108) in
  let t48 = w(s, 304, 101) in
  let t49 = w(s, 305, 110) in
  let t50 = w(s, 306, 97) in
  let t51 = w(s, 307, 109) in
  let t52 = w(s, 308, 101) in
  let t53 = w(s, 309, 34) in
  let t54 = w(s, 310, 58) in
  let t55 = w(s, 311, 34) in
  let t56 = w(s, 312, 97) in
  let t57 = w(s, 313, 112) in
  let t58 = w(s, 314, 112) in
  let t59 = w(s, 315, 46) in
  let t60 = w(s, 316, 115) in
  let t61 = w(s, 317, 113) in
  let t62 = w(s, 318, 108) in
  let t63 = w(s, 319, 105) in
  let t64 = w(s, 320, 116) in
  let t65 = w(s, 321, 101) in
  let t66 = w(s, 322, 34) in
  let t67 = w(s, 323, 125) in
  let t68 = w(s, 324, 125) in
  let t69 = w(s, 325, 125) in
  t69;
fn load_c9(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 114) in
  let t3 = w(s, 259, 101) in
  let t4 = w(s, 260, 100) in
  let t5 = w(s, 261, 105) in
  let t6 = w(s, 262, 115) in
  let t7 = w(s, 263, 34) in
  let t8 = w(s, 264, 58) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 114) in
  let t11 = w(s, 267, 101) in
  let t12 = w(s, 268, 100) in
  let t13 = w(s, 269, 105) in
  let t14 = w(s, 270, 115) in
  let t15 = w(s, 271, 58) in
  let t16 = w(s, 272, 47) in
  let t17 = w(s, 273, 47) in
  let t18 = w(s, 274, 108) in
  let t19 = w(s, 275, 111) in
  let t20 = w(s, 276, 99) in
  let t21 = w(s, 277, 97) in
  let t22 = w(s, 278, 108) in
  let t23 = w(s, 279, 104) in
  let t24 = w(s, 280, 111) in
  let t25 = w(s, 281, 115) in
  let t26 = w(s, 282, 116) in
  let t27 = w(s, 283, 58) in
  let t28 = w(s, 284, 54) in
  let t29 = w(s, 285, 51) in
  let t30 = w(s, 286, 55) in
  let t31 = w(s, 287, 57) in
  let t32 = w(s, 288, 34) in
  let t33 = w(s, 289, 125) in
  t33;
fn load_c10(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 108) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 103) in
  let t5 = w(s, 261, 103) in
  let t6 = w(s, 262, 101) in
  let t7 = w(s, 263, 114) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 58) in
  let t10 = w(s, 266, 123) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 108) in
  let t13 = w(s, 269, 101) in
  let t14 = w(s, 270, 118) in
  let t15 = w(s, 271, 101) in
  let t16 = w(s, 272, 108) in
  let t17 = w(s, 273, 34) in
  let t18 = w(s, 274, 58) in
  let t19 = w(s, 275, 34) in
  let t20 = w(s, 276, 105) in
  let t21 = w(s, 277, 110) in
  let t22 = w(s, 278, 102) in
  let t23 = w(s, 279, 111) in
  let t24 = w(s, 280, 34) in
  let t25 = w(s, 281, 125) in
  let t26 = w(s, 282, 125) in
  t26;
fn load_c11(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 104) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 115) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 48) in
  let t10 = w(s, 266, 46) in
  let t11 = w(s, 267, 48) in
  let t12 = w(s, 268, 46) in
  let t13 = w(s, 269, 48) in
  let t14 = w(s, 270, 46) in
  let t15 = w(s, 271, 48) in
  let t16 = w(s, 272, 34) in
  let t17 = w(s, 273, 44) in
  let t18 = w(s, 274, 34) in
  let t19 = w(s, 275, 112) in
  let t20 = w(s, 276, 111) in
  let t21 = w(s, 277, 114) in
  let t22 = w(s, 278, 116) in
  let t23 = w(s, 279, 34) in
  let t24 = w(s, 280, 58) in
  let t25 = w(s, 281, 56) in
  let t26 = w(s, 282, 48) in
  let t27 = w(s, 283, 56) in
  let t28 = w(s, 284, 48) in
  let t29 = w(s, 285, 44) in
  let t30 = w(s, 286, 34) in
  let t31 = w(s, 287, 112) in
  let t32 = w(s, 288, 117) in
  let t33 = w(s, 289, 98) in
  let t34 = w(s, 290, 108) in
  let t35 = w(s, 291, 105) in
  let t36 = w(s, 292, 99) in
  let t37 = w(s, 293, 34) in
  let t38 = w(s, 294, 58) in
  let t39 = w(s, 295, 34) in
  let t40 = w(s, 296, 46) in
  let t41 = w(s, 297, 47) in
  let t42 = w(s, 298, 100) in
  let t43 = w(s, 299, 105) in
  let t44 = w(s, 300, 115) in
  let t45 = w(s, 301, 116) in
  let t46 = w(s, 302, 34) in
  let t47 = w(s, 303, 125) in
  t47;
fn load_c12(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 36) in
  let t3 = w(s, 259, 115) in
  let t4 = w(s, 260, 99) in
  let t5 = w(s, 261, 104) in
  let t6 = w(s, 262, 101) in
  let t7 = w(s, 263, 109) in
  let t8 = w(s, 264, 97) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 58) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 46) in
  let t13 = w(s, 269, 47) in
  let t14 = w(s, 270, 102) in
  let t15 = w(s, 271, 46) in
  let t16 = w(s, 272, 106) in
  let t17 = w(s, 273, 115) in
  let t18 = w(s, 274, 111) in
  let t19 = w(s, 275, 110) in
  let t20 = w(s, 276, 34) in
  let t21 = w(s, 277, 44) in
  let t22 = w(s, 278, 34) in
  let t23 = w(s, 279, 104) in
  let t24 = w(s, 280, 111) in
  let t25 = w(s, 281, 115) in
  let t26 = w(s, 282, 116) in
  let t27 = w(s, 283, 34) in
  let t28 = w(s, 284, 58) in
  let t29 = w(s, 285, 34) in
  let t30 = w(s, 286, 49) in
  let t31 = w(s, 287, 50) in
  let t32 = w(s, 288, 55) in
  let t33 = w(s, 289, 46) in
  let t34 = w(s, 290, 48) in
  let t35 = w(s, 291, 46) in
  let t36 = w(s, 292, 48) in
  let t37 = w(s, 293, 46) in
  let t38 = w(s, 294, 49) in
  let t39 = w(s, 295, 34) in
  let t40 = w(s, 296, 44) in
  let t41 = w(s, 297, 34) in
  let t42 = w(s, 298, 112) in
  let t43 = w(s, 299, 111) in
  let t44 = w(s, 300, 114) in
  let t45 = w(s, 301, 116) in
  let t46 = w(s, 302, 34) in
  let t47 = w(s, 303, 58) in
  let t48 = w(s, 304, 51) in
  let t49 = w(s, 305, 48) in
  let t50 = w(s, 306, 51) in
  let t51 = w(s, 307, 48) in
  let t52 = w(s, 308, 44) in
  let t53 = w(s, 309, 34) in
  let t54 = w(s, 310, 112) in
  let t55 = w(s, 311, 117) in
  let t56 = w(s, 312, 98) in
  let t57 = w(s, 313, 108) in
  let t58 = w(s, 314, 105) in
  let t59 = w(s, 315, 99) in
  let t60 = w(s, 316, 34) in
  let t61 = w(s, 317, 58) in
  let t62 = w(s, 318, 34) in
  let t63 = w(s, 319, 46) in
  let t64 = w(s, 320, 47) in
  let t65 = w(s, 321, 112) in
  let t66 = w(s, 322, 117) in
  let t67 = w(s, 323, 98) in
  let t68 = w(s, 324, 34) in
  let t69 = w(s, 325, 44) in
  let t70 = w(s, 326, 34) in
  let t71 = w(s, 327, 112) in
  let t72 = w(s, 328, 97) in
  let t73 = w(s, 329, 103) in
  let t74 = w(s, 330, 105) in
  let t75 = w(s, 331, 110) in
  let t76 = w(s, 332, 97) in
  let t77 = w(s, 333, 116) in
  let t78 = w(s, 334, 101) in
  let t79 = w(s, 335, 34) in
  let t80 = w(s, 336, 58) in
  let t81 = w(s, 337, 123) in
  let t82 = w(s, 338, 125) in
  let t83 = w(s, 339, 44) in
  let t84 = w(s, 340, 34) in
  let t85 = w(s, 341, 111) in
  let t86 = w(s, 342, 114) in
  let t87 = w(s, 343, 105) in
  let t88 = w(s, 344, 103) in
  let t89 = w(s, 345, 105) in
  let t90 = w(s, 346, 110) in
  let t91 = w(s, 347, 115) in
  let t92 = w(s, 348, 34) in
  let t93 = w(s, 349, 58) in
  let t94 = w(s, 350, 91) in
  let t95 = w(s, 351, 93) in
  let t96 = w(s, 352, 44) in
  let t97 = w(s, 353, 34) in
  let t98 = w(s, 354, 97) in
  let t99 = w(s, 355, 117) in
  let t100 = w(s, 356, 116) in
  let t101 = w(s, 357, 104) in
  let t102 = w(s, 358, 101) in
  let t103 = w(s, 359, 110) in
  let t104 = w(s, 360, 116) in
  let t105 = w(s, 361, 105) in
  let t106 = w(s, 362, 99) in
  let t107 = w(s, 363, 97) in
  let t108 = w(s, 364, 116) in
  let t109 = w(s, 365, 105) in
  let t110 = w(s, 366, 111) in
  let t111 = w(s, 367, 110) in
  let t112 = w(s, 368, 34) in
  let t113 = w(s, 369, 58) in
  let t114 = w(s, 370, 123) in
  let t115 = w(s, 371, 125) in
  let t116 = w(s, 372, 44) in
  let t117 = w(s, 373, 34) in
  let t118 = w(s, 374, 109) in
  let t119 = w(s, 375, 111) in
  let t120 = w(s, 376, 110) in
  let t121 = w(s, 377, 103) in
  let t122 = w(s, 378, 111) in
  let t123 = w(s, 379, 100) in
  let t124 = w(s, 380, 98) in
  let t125 = w(s, 381, 34) in
  let t126 = w(s, 382, 58) in
  let t127 = w(s, 383, 34) in
  let t128 = w(s, 384, 109) in
  let t129 = w(s, 385, 34) in
  let t130 = w(s, 386, 44) in
  let t131 = w(s, 387, 34) in
  let t132 = w(s, 388, 112) in
  let t133 = w(s, 389, 111) in
  let t134 = w(s, 390, 115) in
  let t135 = w(s, 391, 116) in
  let t136 = w(s, 392, 103) in
  let t137 = w(s, 393, 114) in
  let t138 = w(s, 394, 101) in
  let t139 = w(s, 395, 115) in
  let t140 = w(s, 396, 34) in
  let t141 = w(s, 397, 58) in
  let t142 = w(s, 398, 34) in
  let t143 = w(s, 399, 112) in
  let t144 = w(s, 400, 34) in
  let t145 = w(s, 401, 44) in
  let t146 = w(s, 402, 34) in
  let t147 = w(s, 403, 115) in
  let t148 = w(s, 404, 113) in
  let t149 = w(s, 405, 108) in
  let t150 = w(s, 406, 105) in
  let t151 = w(s, 407, 116) in
  let t152 = w(s, 408, 101) in
  let t153 = w(s, 409, 34) in
  let t154 = w(s, 410, 58) in
  let t155 = w(s, 411, 123) in
  let t156 = w(s, 412, 125) in
  let t157 = w(s, 413, 44) in
  let t158 = w(s, 414, 34) in
  let t159 = w(s, 415, 114) in
  let t160 = w(s, 416, 101) in
  let t161 = w(s, 417, 100) in
  let t162 = w(s, 418, 105) in
  let t163 = w(s, 419, 115) in
  let t164 = w(s, 420, 34) in
  let t165 = w(s, 421, 58) in
  let t166 = w(s, 422, 34) in
  let t167 = w(s, 423, 114) in
  let t168 = w(s, 424, 34) in
  let t169 = w(s, 425, 44) in
  let t170 = w(s, 426, 34) in
  let t171 = w(s, 427, 108) in
  let t172 = w(s, 428, 111) in
  let t173 = w(s, 429, 103) in
  let t174 = w(s, 430, 103) in
  let t175 = w(s, 431, 101) in
  let t176 = w(s, 432, 114) in
  let t177 = w(s, 433, 34) in
  let t178 = w(s, 434, 58) in
  let t179 = w(s, 435, 123) in
  let t180 = w(s, 436, 125) in
  let t181 = w(s, 437, 125) in
  t181;
fn load_c13(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 10) in
  let t2 = w(s, 258, 32) in
  let t3 = w(s, 259, 32) in
  let t4 = w(s, 260, 34) in
  let t5 = w(s, 261, 104) in
  let t6 = w(s, 262, 111) in
  let t7 = w(s, 263, 115) in
  let t8 = w(s, 264, 116) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 58) in
  let t11 = w(s, 267, 32) in
  let t12 = w(s, 268, 34) in
  let t13 = w(s, 269, 108) in
  let t14 = w(s, 270, 111) in
  let t15 = w(s, 271, 99) in
  let t16 = w(s, 272, 97) in
  let t17 = w(s, 273, 108) in
  let t18 = w(s, 274, 104) in
  let t19 = w(s, 275, 111) in
  let t20 = w(s, 276, 115) in
  let t21 = w(s, 277, 116) in
  let t22 = w(s, 278, 34) in
  let t23 = w(s, 279, 44) in
  let t24 = w(s, 280, 10) in
  let t25 = w(s, 281, 32) in
  let t26 = w(s, 282, 32) in
  let t27 = w(s, 283, 34) in
  let t28 = w(s, 284, 112) in
  let t29 = w(s, 285, 111) in
  let t30 = w(s, 286, 114) in
  let t31 = w(s, 287, 116) in
  let t32 = w(s, 288, 34) in
  let t33 = w(s, 289, 58) in
  let t34 = w(s, 290, 32) in
  let t35 = w(s, 291, 51) in
  let t36 = w(s, 292, 48) in
  let t37 = w(s, 293, 51) in
  let t38 = w(s, 294, 48) in
  let t39 = w(s, 295, 10) in
  let t40 = w(s, 296, 125) in
  t40;
fn load_c14(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 111) in
  let t3 = w(s, 259, 114) in
  let t4 = w(s, 260, 105) in
  let t5 = w(s, 261, 103) in
  let t6 = w(s, 262, 105) in
  let t7 = w(s, 263, 110) in
  let t8 = w(s, 264, 115) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 58) in
  let t11 = w(s, 267, 91) in
  let t12 = w(s, 268, 34) in
  let t13 = w(s, 269, 104) in
  let t14 = w(s, 270, 116) in
  let t15 = w(s, 271, 116) in
  let t16 = w(s, 272, 112) in
  let t17 = w(s, 273, 115) in
  let t18 = w(s, 274, 58) in
  let t19 = w(s, 275, 47) in
  let t20 = w(s, 276, 47) in
  let t21 = w(s, 277, 97) in
  let t22 = w(s, 278, 112) in
  let t23 = w(s, 279, 112) in
  let t24 = w(s, 280, 46) in
  let t25 = w(s, 281, 101) in
  let t26 = w(s, 282, 120) in
  let t27 = w(s, 283, 97) in
  let t28 = w(s, 284, 109) in
  let t29 = w(s, 285, 112) in
  let t30 = w(s, 286, 108) in
  let t31 = w(s, 287, 101) in
  let t32 = w(s, 288, 46) in
  let t33 = w(s, 289, 99) in
  let t34 = w(s, 290, 111) in
  let t35 = w(s, 291, 109) in
  let t36 = w(s, 292, 34) in
  let t37 = w(s, 293, 44) in
  let t38 = w(s, 294, 34) in
  let t39 = w(s, 295, 104) in
  let t40 = w(s, 296, 116) in
  let t41 = w(s, 297, 116) in
  let t42 = w(s, 298, 112) in
  let t43 = w(s, 299, 58) in
  let t44 = w(s, 300, 47) in
  let t45 = w(s, 301, 47) in
  let t46 = w(s, 302, 108) in
  let t47 = w(s, 303, 111) in
  let t48 = w(s, 304, 99) in
  let t49 = w(s, 305, 97) in
  let t50 = w(s, 306, 108) in
  let t51 = w(s, 307, 104) in
  let t52 = w(s, 308, 111) in
  let t53 = w(s, 309, 115) in
  let t54 = w(s, 310, 116) in
  let t55 = w(s, 311, 58) in
  let t56 = w(s, 312, 53) in
  let t57 = w(s, 313, 49) in
  let t58 = w(s, 314, 55) in
  let t59 = w(s, 315, 51) in
  let t60 = w(s, 316, 34) in
  let t61 = w(s, 317, 93) in
  let t62 = w(s, 318, 125) in
  t62;
fn load_c15(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 97) in
  let t4 = w(s, 260, 103) in
  let t5 = w(s, 261, 105) in
  let t6 = w(s, 262, 110) in
  let t7 = w(s, 263, 97) in
  let t8 = w(s, 264, 116) in
  let t9 = w(s, 265, 101) in
  let t10 = w(s, 266, 34) in
  let t11 = w(s, 267, 58) in
  let t12 = w(s, 268, 123) in
  let t13 = w(s, 269, 34) in
  let t14 = w(s, 270, 100) in
  let t15 = w(s, 271, 101) in
  let t16 = w(s, 272, 102) in
  let t17 = w(s, 273, 97) in
  let t18 = w(s, 274, 117) in
  let t19 = w(s, 275, 108) in
  let t20 = w(s, 276, 116) in
  let t21 = w(s, 277, 34) in
  let t22 = w(s, 278, 58) in
  let t23 = w(s, 279, 50) in
  let t24 = w(s, 280, 53) in
  let t25 = w(s, 281, 44) in
  let t26 = w(s, 282, 34) in
  let t27 = w(s, 283, 109) in
  let t28 = w(s, 284, 97) in
  let t29 = w(s, 285, 120) in
  let t30 = w(s, 286, 34) in
  let t31 = w(s, 287, 58) in
  let t32 = w(s, 288, 49) in
  let t33 = w(s, 289, 48) in
  let t34 = w(s, 290, 48) in
  let t35 = w(s, 291, 125) in
  let t36 = w(s, 292, 125) in
  t36;
fn load_c16(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 97) in
  let t3 = w(s, 259, 117) in
  let t4 = w(s, 260, 116) in
  let t5 = w(s, 261, 104) in
  let t6 = w(s, 262, 101) in
  let t7 = w(s, 263, 110) in
  let t8 = w(s, 264, 116) in
  let t9 = w(s, 265, 105) in
  let t10 = w(s, 266, 99) in
  let t11 = w(s, 267, 97) in
  let t12 = w(s, 268, 116) in
  let t13 = w(s, 269, 105) in
  let t14 = w(s, 270, 111) in
  let t15 = w(s, 271, 110) in
  let t16 = w(s, 272, 34) in
  let t17 = w(s, 273, 58) in
  let t18 = w(s, 274, 123) in
  let t19 = w(s, 275, 34) in
  let t20 = w(s, 276, 97) in
  let t21 = w(s, 277, 117) in
  let t22 = w(s, 278, 116) in
  let t23 = w(s, 279, 104) in
  let t24 = w(s, 280, 83) in
  let t25 = w(s, 281, 116) in
  let t26 = w(s, 282, 114) in
  let t27 = w(s, 283, 97) in
  let t28 = w(s, 284, 116) in
  let t29 = w(s, 285, 101) in
  let t30 = w(s, 286, 103) in
  let t31 = w(s, 287, 105) in
  let t32 = w(s, 288, 101) in
  let t33 = w(s, 289, 115) in
  let t34 = w(s, 290, 34) in
  let t35 = w(s, 291, 58) in
  let t36 = w(s, 292, 91) in
  let t37 = w(s, 293, 34) in
  let t38 = w(s, 294, 106) in
  let t39 = w(s, 295, 119) in
  let t40 = w(s, 296, 116) in
  let t41 = w(s, 297, 34) in
  let t42 = w(s, 298, 44) in
  let t43 = w(s, 299, 34) in
  let t44 = w(s, 300, 108) in
  let t45 = w(s, 301, 111) in
  let t46 = w(s, 302, 99) in
  let t47 = w(s, 303, 97) in
  let t48 = w(s, 304, 108) in
  let t49 = w(s, 305, 34) in
  let t50 = w(s, 306, 93) in
  let t51 = w(s, 307, 125) in
  let t52 = w(s, 308, 125) in
  t52;
fn load_c17(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 115) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 103) in
  let t7 = w(s, 263, 114) in
  let t8 = w(s, 264, 101) in
  let t9 = w(s, 265, 115) in
  let t10 = w(s, 266, 34) in
  let t11 = w(s, 267, 58) in
  let t12 = w(s, 268, 123) in
  let t13 = w(s, 269, 34) in
  let t14 = w(s, 270, 99) in
  let t15 = w(s, 271, 108) in
  let t16 = w(s, 272, 105) in
  let t17 = w(s, 273, 101) in
  let t18 = w(s, 274, 110) in
  let t19 = w(s, 275, 116) in
  let t20 = w(s, 276, 34) in
  let t21 = w(s, 277, 58) in
  let t22 = w(s, 278, 34) in
  let t23 = w(s, 279, 112) in
  let t24 = w(s, 280, 103) in
  let t25 = w(s, 281, 34) in
  let t26 = w(s, 282, 44) in
  let t27 = w(s, 283, 34) in
  let t28 = w(s, 284, 99) in
  let t29 = w(s, 285, 111) in
  let t30 = w(s, 286, 110) in
  let t31 = w(s, 287, 110) in
  let t32 = w(s, 288, 101) in
  let t33 = w(s, 289, 99) in
  let t34 = w(s, 290, 116) in
  let t35 = w(s, 291, 105) in
  let t36 = w(s, 292, 111) in
  let t37 = w(s, 293, 110) in
  let t38 = w(s, 294, 34) in
  let t39 = w(s, 295, 58) in
  let t40 = w(s, 296, 34) in
  let t41 = w(s, 297, 112) in
  let t42 = w(s, 298, 111) in
  let t43 = w(s, 299, 115) in
  let t44 = w(s, 300, 116) in
  let t45 = w(s, 301, 103) in
  let t46 = w(s, 302, 114) in
  let t47 = w(s, 303, 101) in
  let t48 = w(s, 304, 115) in
  let t49 = w(s, 305, 58) in
  let t50 = w(s, 306, 47) in
  let t51 = w(s, 307, 47) in
  let t52 = w(s, 308, 108) in
  let t53 = w(s, 309, 111) in
  let t54 = w(s, 310, 99) in
  let t55 = w(s, 311, 97) in
  let t56 = w(s, 312, 108) in
  let t57 = w(s, 313, 104) in
  let t58 = w(s, 314, 111) in
  let t59 = w(s, 315, 115) in
  let t60 = w(s, 316, 116) in
  let t61 = w(s, 317, 47) in
  let t62 = w(s, 318, 100) in
  let t63 = w(s, 319, 98) in
  let t64 = w(s, 320, 34) in
  let t65 = w(s, 321, 125) in
  let t66 = w(s, 322, 125) in
  t66;
fn load_c18(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 108) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 103) in
  let t5 = w(s, 261, 103) in
  let t6 = w(s, 262, 101) in
  let t7 = w(s, 263, 114) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 58) in
  let t10 = w(s, 266, 123) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 108) in
  let t13 = w(s, 269, 101) in
  let t14 = w(s, 270, 118) in
  let t15 = w(s, 271, 101) in
  let t16 = w(s, 272, 108) in
  let t17 = w(s, 273, 34) in
  let t18 = w(s, 274, 58) in
  let t19 = w(s, 275, 34) in
  let t20 = w(s, 276, 100) in
  let t21 = w(s, 277, 101) in
  let t22 = w(s, 278, 98) in
  let t23 = w(s, 279, 117) in
  let t24 = w(s, 280, 103) in
  let t25 = w(s, 281, 34) in
  let t26 = w(s, 282, 44) in
  let t27 = w(s, 283, 34) in
  let t28 = w(s, 284, 112) in
  let t29 = w(s, 285, 114) in
  let t30 = w(s, 286, 101) in
  let t31 = w(s, 287, 116) in
  let t32 = w(s, 288, 116) in
  let t33 = w(s, 289, 121) in
  let t34 = w(s, 290, 34) in
  let t35 = w(s, 291, 58) in
  let t36 = w(s, 292, 116) in
  let t37 = w(s, 293, 114) in
  let t38 = w(s, 294, 117) in
  let t39 = w(s, 295, 101) in
  let t40 = w(s, 296, 125) in
  let t41 = w(s, 297, 125) in
  t41;
fn load_c19(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 36) in
  let t3 = w(s, 259, 115) in
  let t4 = w(s, 260, 99) in
  let t5 = w(s, 261, 104) in
  let t6 = w(s, 262, 101) in
  let t7 = w(s, 263, 109) in
  let t8 = w(s, 264, 97) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 58) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 104) in
  let t13 = w(s, 269, 116) in
  let t14 = w(s, 270, 116) in
  let t15 = w(s, 271, 112) in
  let t16 = w(s, 272, 58) in
  let t17 = w(s, 273, 47) in
  let t18 = w(s, 274, 47) in
  let t19 = w(s, 275, 106) in
  let t20 = w(s, 276, 115) in
  let t21 = w(s, 277, 111) in
  let t22 = w(s, 278, 110) in
  let t23 = w(s, 279, 45) in
  let t24 = w(s, 280, 115) in
  let t25 = w(s, 281, 99) in
  let t26 = w(s, 282, 104) in
  let t27 = w(s, 283, 101) in
  let t28 = w(s, 284, 109) in
  let t29 = w(s, 285, 97) in
  let t30 = w(s, 286, 46) in
  let t31 = w(s, 287, 111) in
  let t32 = w(s, 288, 114) in
  let t33 = w(s, 289, 103) in
  let t34 = w(s, 290, 47) in
  let t35 = w(s, 291, 100) in
  let t36 = w(s, 292, 114) in
  let t37 = w(s, 293, 97) in
  let t38 = w(s, 294, 102) in
  let t39 = w(s, 295, 116) in
  let t40 = w(s, 296, 45) in
  let t41 = w(s, 297, 48) in
  let t42 = w(s, 298, 55) in
  let t43 = w(s, 299, 47) in
  let t44 = w(s, 300, 115) in
  let t45 = w(s, 301, 99) in
  let t46 = w(s, 302, 104) in
  let t47 = w(s, 303, 101) in
  let t48 = w(s, 304, 109) in
  let t49 = w(s, 305, 97) in
  let t50 = w(s, 306, 35) in
  let t51 = w(s, 307, 34) in
  let t52 = w(s, 308, 44) in
  let t53 = w(s, 309, 34) in
  let t54 = w(s, 310, 114) in
  let t55 = w(s, 311, 101) in
  let t56 = w(s, 312, 100) in
  let t57 = w(s, 313, 105) in
  let t58 = w(s, 314, 115) in
  let t59 = w(s, 315, 34) in
  let t60 = w(s, 316, 58) in
  let t61 = w(s, 317, 123) in
  let t62 = w(s, 318, 34) in
  let t63 = w(s, 319, 104) in
  let t64 = w(s, 320, 111) in
  let t65 = w(s, 321, 115) in
  let t66 = w(s, 322, 116) in
  let t67 = w(s, 323, 34) in
  let t68 = w(s, 324, 58) in
  let t69 = w(s, 325, 34) in
  let t70 = w(s, 326, 49) in
  let t71 = w(s, 327, 50) in
  let t72 = w(s, 328, 55) in
  let t73 = w(s, 329, 46) in
  let t74 = w(s, 330, 48) in
  let t75 = w(s, 331, 46) in
  let t76 = w(s, 332, 48) in
  let t77 = w(s, 333, 46) in
  let t78 = w(s, 334, 49) in
  let t79 = w(s, 335, 34) in
  let t80 = w(s, 336, 125) in
  let t81 = w(s, 337, 125) in
  t81;
fn load_c20(s:ints) -> ints =
  s;
fn load_c21(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 125) in
  t1;
fn load_c22(s:ints) -> ints =
  let t0 = w(s, 256, 91) in
  let t1 = w(s, 257, 93) in
  t1;
fn load_c23(s:ints) -> ints =
  let t0 = w(s, 256, 34) in
  let t1 = w(s, 257, 102) in
  let t2 = w(s, 258, 101) in
  let t3 = w(s, 259, 97) in
  let t4 = w(s, 260, 116) in
  let t5 = w(s, 261, 104) in
  let t6 = w(s, 262, 101) in
  let t7 = w(s, 263, 114) in
  let t8 = w(s, 264, 115) in
  let t9 = w(s, 265, 34) in
  t9;
fn load_c24(s:ints) -> ints =
  let t0 = w(s, 256, 49) in
  let t1 = w(s, 257, 50) in
  let t2 = w(s, 258, 51) in
  t2;
fn load_c25(s:ints) -> ints =
  let t0 = w(s, 256, 116) in
  let t1 = w(s, 257, 114) in
  let t2 = w(s, 258, 117) in
  let t3 = w(s, 259, 101) in
  t3;
fn load_c26(s:ints) -> ints =
  let t0 = w(s, 256, 110) in
  let t1 = w(s, 257, 117) in
  let t2 = w(s, 258, 108) in
  let t3 = w(s, 259, 108) in
  t3;
fn load_c27(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 117) in
  let t3 = w(s, 259, 110) in
  let t4 = w(s, 260, 107) in
  let t5 = w(s, 261, 110) in
  let t6 = w(s, 262, 111) in
  let t7 = w(s, 263, 119) in
  let t8 = w(s, 264, 110) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 58) in
  let t11 = w(s, 267, 49) in
  let t12 = w(s, 268, 125) in
  t12;
fn load_c28(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 114) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 51) in
  let t9 = w(s, 265, 48) in
  let t10 = w(s, 266, 51) in
  let t11 = w(s, 267, 48) in
  let t12 = w(s, 268, 44) in
  let t13 = w(s, 269, 34) in
  let t14 = w(s, 270, 112) in
  let t15 = w(s, 271, 111) in
  let t16 = w(s, 272, 114) in
  let t17 = w(s, 273, 116) in
  let t18 = w(s, 274, 34) in
  let t19 = w(s, 275, 58) in
  let t20 = w(s, 276, 52) in
  let t21 = w(s, 277, 48) in
  let t22 = w(s, 278, 52) in
  let t23 = w(s, 279, 48) in
  let t24 = w(s, 280, 125) in
  t24;
fn load_c29(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 104) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 115) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 97) in
  let t10 = w(s, 266, 34) in
  let t11 = w(s, 267, 44) in
  let t12 = w(s, 268, 34) in
  let t13 = w(s, 269, 104) in
  let t14 = w(s, 270, 111) in
  let t15 = w(s, 271, 115) in
  let t16 = w(s, 272, 116) in
  let t17 = w(s, 273, 34) in
  let t18 = w(s, 274, 58) in
  let t19 = w(s, 275, 34) in
  let t20 = w(s, 276, 98) in
  let t21 = w(s, 277, 34) in
  let t22 = w(s, 278, 125) in
  t22;
fn load_c30(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 117) in
  let t4 = w(s, 260, 98) in
  let t5 = w(s, 261, 108) in
  let t6 = w(s, 262, 105) in
  let t7 = w(s, 263, 99) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 58) in
  let t10 = w(s, 266, 34) in
  let t11 = w(s, 267, 97) in
  let t12 = w(s, 268, 34) in
  let t13 = w(s, 269, 44) in
  let t14 = w(s, 270, 34) in
  let t15 = w(s, 271, 112) in
  let t16 = w(s, 272, 117) in
  let t17 = w(s, 273, 98) in
  let t18 = w(s, 274, 108) in
  let t19 = w(s, 275, 105) in
  let t20 = w(s, 276, 99) in
  let t21 = w(s, 277, 34) in
  let t22 = w(s, 278, 58) in
  let t23 = w(s, 279, 34) in
  let t24 = w(s, 280, 98) in
  let t25 = w(s, 281, 34) in
  let t26 = w(s, 282, 125) in
  t26;
fn load_c31(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 97) in
  let t4 = w(s, 260, 103) in
  let t5 = w(s, 261, 105) in
  let t6 = w(s, 262, 110) in
  let t7 = w(s, 263, 97) in
  let t8 = w(s, 264, 116) in
  let t9 = w(s, 265, 101) in
  let t10 = w(s, 266, 34) in
  let t11 = w(s, 267, 58) in
  let t12 = w(s, 268, 123) in
  let t13 = w(s, 269, 125) in
  let t14 = w(s, 270, 44) in
  let t15 = w(s, 271, 34) in
  let t16 = w(s, 272, 112) in
  let t17 = w(s, 273, 97) in
  let t18 = w(s, 274, 103) in
  let t19 = w(s, 275, 105) in
  let t20 = w(s, 276, 110) in
  let t21 = w(s, 277, 97) in
  let t22 = w(s, 278, 116) in
  let t23 = w(s, 279, 101) in
  let t24 = w(s, 280, 34) in
  let t25 = w(s, 281, 58) in
  let t26 = w(s, 282, 123) in
  let t27 = w(s, 283, 125) in
  let t28 = w(s, 284, 125) in
  t28;
fn load_c32(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 111) in
  let t3 = w(s, 259, 114) in
  let t4 = w(s, 260, 105) in
  let t5 = w(s, 261, 103) in
  let t6 = w(s, 262, 105) in
  let t7 = w(s, 263, 110) in
  let t8 = w(s, 264, 115) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 58) in
  let t11 = w(s, 267, 91) in
  let t12 = w(s, 268, 93) in
  let t13 = w(s, 269, 44) in
  let t14 = w(s, 270, 34) in
  let t15 = w(s, 271, 111) in
  let t16 = w(s, 272, 114) in
  let t17 = w(s, 273, 105) in
  let t18 = w(s, 274, 103) in
  let t19 = w(s, 275, 105) in
  let t20 = w(s, 276, 110) in
  let t21 = w(s, 277, 115) in
  let t22 = w(s, 278, 34) in
  let t23 = w(s, 279, 58) in
  let t24 = w(s, 280, 91) in
  let t25 = w(s, 281, 93) in
  let t26 = w(s, 282, 125) in
  t26;
fn load_c33(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 97) in
  let t3 = w(s, 259, 117) in
  let t4 = w(s, 260, 116) in
  let t5 = w(s, 261, 104) in
  let t6 = w(s, 262, 101) in
  let t7 = w(s, 263, 110) in
  let t8 = w(s, 264, 116) in
  let t9 = w(s, 265, 105) in
  let t10 = w(s, 266, 99) in
  let t11 = w(s, 267, 97) in
  let t12 = w(s, 268, 116) in
  let t13 = w(s, 269, 105) in
  let t14 = w(s, 270, 111) in
  let t15 = w(s, 271, 110) in
  let t16 = w(s, 272, 34) in
  let t17 = w(s, 273, 58) in
  let t18 = w(s, 274, 123) in
  let t19 = w(s, 275, 125) in
  let t20 = w(s, 276, 44) in
  let t21 = w(s, 277, 34) in
  let t22 = w(s, 278, 97) in
  let t23 = w(s, 279, 117) in
  let t24 = w(s, 280, 116) in
  let t25 = w(s, 281, 104) in
  let t26 = w(s, 282, 101) in
  let t27 = w(s, 283, 110) in
  let t28 = w(s, 284, 116) in
  let t29 = w(s, 285, 105) in
  let t30 = w(s, 286, 99) in
  let t31 = w(s, 287, 97) in
  let t32 = w(s, 288, 116) in
  let t33 = w(s, 289, 105) in
  let t34 = w(s, 290, 111) in
  let t35 = w(s, 291, 110) in
  let t36 = w(s, 292, 34) in
  let t37 = w(s, 293, 58) in
  let t38 = w(s, 294, 123) in
  let t39 = w(s, 295, 125) in
  let t40 = w(s, 296, 125) in
  t40;
fn load_c34(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 108) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 103) in
  let t5 = w(s, 261, 103) in
  let t6 = w(s, 262, 101) in
  let t7 = w(s, 263, 114) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 58) in
  let t10 = w(s, 266, 123) in
  let t11 = w(s, 267, 125) in
  let t12 = w(s, 268, 44) in
  let t13 = w(s, 269, 34) in
  let t14 = w(s, 270, 108) in
  let t15 = w(s, 271, 111) in
  let t16 = w(s, 272, 103) in
  let t17 = w(s, 273, 103) in
  let t18 = w(s, 274, 101) in
  let t19 = w(s, 275, 114) in
  let t20 = w(s, 276, 34) in
  let t21 = w(s, 277, 58) in
  let t22 = w(s, 278, 123) in
  let t23 = w(s, 279, 125) in
  let t24 = w(s, 280, 125) in
  t24;
fn load_c35(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 114) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 51) in
  let t9 = w(s, 265, 48) in
  let t10 = w(s, 266, 51) in
  let t11 = w(s, 267, 48) in
  let t12 = w(s, 268, 44) in
  let t13 = w(s, 269, 125) in
  t13;
fn load_c36(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 97) in
  let t4 = w(s, 260, 103) in
  let t5 = w(s, 261, 105) in
  let t6 = w(s, 262, 110) in
  let t7 = w(s, 263, 97) in
  let t8 = w(s, 264, 116) in
  let t9 = w(s, 265, 101) in
  let t10 = w(s, 266, 34) in
  let t11 = w(s, 267, 58) in
  let t12 = w(s, 268, 123) in
  let t13 = w(s, 269, 34) in
  let t14 = w(s, 270, 100) in
  let t15 = w(s, 271, 101) in
  let t16 = w(s, 272, 102) in
  let t17 = w(s, 273, 97) in
  let t18 = w(s, 274, 117) in
  let t19 = w(s, 275, 108) in
  let t20 = w(s, 276, 116) in
  let t21 = w(s, 277, 34) in
  let t22 = w(s, 278, 58) in
  let t23 = w(s, 279, 49) in
  let t24 = w(s, 280, 48) in
  let t25 = w(s, 281, 44) in
  let t26 = w(s, 282, 125) in
  let t27 = w(s, 283, 125) in
  t27;
fn load_c37(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 111) in
  let t3 = w(s, 259, 114) in
  let t4 = w(s, 260, 105) in
  let t5 = w(s, 261, 103) in
  let t6 = w(s, 262, 105) in
  let t7 = w(s, 263, 110) in
  let t8 = w(s, 264, 115) in
  let t9 = w(s, 265, 34) in
  let t10 = w(s, 266, 58) in
  let t11 = w(s, 267, 91) in
  let t12 = w(s, 268, 34) in
  let t13 = w(s, 269, 104) in
  let t14 = w(s, 270, 116) in
  let t15 = w(s, 271, 116) in
  let t16 = w(s, 272, 112) in
  let t17 = w(s, 273, 58) in
  let t18 = w(s, 274, 47) in
  let t19 = w(s, 275, 47) in
  let t20 = w(s, 276, 97) in
  let t21 = w(s, 277, 34) in
  let t22 = w(s, 278, 44) in
  let t23 = w(s, 279, 93) in
  let t24 = w(s, 280, 125) in
  t24;
fn load_c38(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 112) in
  let t2 = w(s, 258, 111) in
  let t3 = w(s, 259, 114) in
  let t4 = w(s, 260, 116) in
  let t5 = w(s, 261, 58) in
  let t6 = w(s, 262, 51) in
  let t7 = w(s, 263, 48) in
  let t8 = w(s, 264, 51) in
  let t9 = w(s, 265, 48) in
  let t10 = w(s, 266, 125) in
  t10;
fn load_c39(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 104) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 115) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 97) in
  let t10 = w(s, 266, 34) in
  let t11 = w(s, 267, 32) in
  let t12 = w(s, 268, 34) in
  let t13 = w(s, 269, 112) in
  let t14 = w(s, 270, 111) in
  let t15 = w(s, 271, 114) in
  let t16 = w(s, 272, 116) in
  let t17 = w(s, 273, 34) in
  let t18 = w(s, 274, 58) in
  let t19 = w(s, 275, 51) in
  let t20 = w(s, 276, 48) in
  let t21 = w(s, 277, 51) in
  let t22 = w(s, 278, 48) in
  let t23 = w(s, 279, 125) in
  t23;
fn load_c40(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 104) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 115) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 97) in
  let t10 = w(s, 266, 0) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 125) in
  t12;
fn load_c41(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 104) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 115) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 97) in
  let t10 = w(s, 266, 10) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 125) in
  t12;
fn load_c42(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 104) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 115) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 97) in
  let t10 = w(s, 266, 127) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 125) in
  t12;
fn load_c43(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 114) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 51) in
  let t9 = w(s, 265, 48) in
  let t10 = w(s, 266, 51) in
  let t11 = w(s, 267, 48) in
  t11;
fn load_c44(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 114) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 51) in
  let t9 = w(s, 265, 48) in
  let t10 = w(s, 266, 51) in
  let t11 = w(s, 267, 48) in
  let t12 = w(s, 268, 125) in
  let t13 = w(s, 269, 125) in
  t13;
fn load_c45(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 114) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 51) in
  let t9 = w(s, 265, 48) in
  let t10 = w(s, 266, 51) in
  let t11 = w(s, 267, 48) in
  let t12 = w(s, 268, 125) in
  let t13 = w(s, 269, 32) in
  let t14 = w(s, 270, 101) in
  let t15 = w(s, 271, 120) in
  let t16 = w(s, 272, 116) in
  let t17 = w(s, 273, 114) in
  let t18 = w(s, 274, 97) in
  t18;
fn load_c46(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 104) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 115) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 34) in
  let t9 = w(s, 265, 92) in
  let t10 = w(s, 266, 118) in
  let t11 = w(s, 267, 34) in
  let t12 = w(s, 268, 125) in
  t12;
fn load_c47(s:ints) -> ints =
  let t0 = w(s, 256, 123) in
  let t1 = w(s, 257, 34) in
  let t2 = w(s, 258, 112) in
  let t3 = w(s, 259, 111) in
  let t4 = w(s, 260, 114) in
  let t5 = w(s, 261, 116) in
  let t6 = w(s, 262, 34) in
  let t7 = w(s, 263, 58) in
  let t8 = w(s, 264, 48) in
  let t9 = w(s, 265, 51) in
  let t10 = w(s, 266, 48) in
  let t11 = w(s, 267, 51) in
  let t12 = w(s, 268, 48) in
  let t13 = w(s, 269, 125) in
  t13;

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in let r0 = run_case(l0, 0, 32, 1) in
  let l1 = load_c1(r0) in let r1 = run_case(l1, 1, 23, 1) in
  let l2 = load_c2(r1) in let r2 = run_case(l2, 2, 59, 1) in
  let l3 = load_c3(r2) in let r3 = run_case(l3, 3, 36, 1) in
  let l4 = load_c4(r3) in let r4 = run_case(l4, 4, 37, 1) in
  let l5 = load_c5(r4) in let r5 = run_case(l5, 5, 54, 1) in
  let l6 = load_c6(r5) in let r6 = run_case(l6, 6, 43, 1) in
  let l7 = load_c7(r6) in let r7 = run_case(l7, 7, 44, 1) in
  let l8 = load_c8(r7) in let r8 = run_case(l8, 8, 70, 1) in
  let l9 = load_c9(r8) in let r9 = run_case(l9, 9, 34, 1) in
  let l10 = load_c10(r9) in let r10 = run_case(l10, 10, 27, 1) in
  let l11 = load_c11(r10) in let r11 = run_case(l11, 11, 48, 1) in
  let l12 = load_c12(r11) in let r12 = run_case(l12, 12, 182, 1) in
  let l13 = load_c13(r12) in let r13 = run_case(l13, 13, 41, 1) in
  let l14 = load_c14(r13) in let r14 = run_case(l14, 14, 63, 1) in
  let l15 = load_c15(r14) in let r15 = run_case(l15, 15, 37, 1) in
  let l16 = load_c16(r15) in let r16 = run_case(l16, 16, 53, 1) in
  let l17 = load_c17(r16) in let r17 = run_case(l17, 17, 67, 1) in
  let l18 = load_c18(r17) in let r18 = run_case(l18, 18, 42, 1) in
  let l19 = load_c19(r18) in let r19 = run_case(l19, 19, 82, 1) in
  let l20 = load_c20(r19) in let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in let r23 = run_case(l23, 23, 10, 0) in
  let l24 = load_c24(r23) in let r24 = run_case(l24, 24, 3, 0) in
  let l25 = load_c25(r24) in let r25 = run_case(l25, 25, 4, 0) in
  let l26 = load_c26(r25) in let r26 = run_case(l26, 26, 4, 0) in
  let l27 = load_c27(r26) in let r27 = run_case(l27, 27, 13, 0) in
  let l28 = load_c28(r27) in let r28 = run_case(l28, 28, 25, 0) in
  let l29 = load_c29(r28) in let r29 = run_case(l29, 29, 23, 0) in
  let l30 = load_c30(r29) in let r30 = run_case(l30, 30, 27, 0) in
  let l31 = load_c31(r30) in let r31 = run_case(l31, 31, 29, 0) in
  let l32 = load_c32(r31) in let r32 = run_case(l32, 32, 27, 0) in
  let l33 = load_c33(r32) in let r33 = run_case(l33, 33, 41, 0) in
  let l34 = load_c34(r33) in let r34 = run_case(l34, 34, 25, 0) in
  let l35 = load_c35(r34) in let r35 = run_case(l35, 35, 14, 0) in
  let l36 = load_c36(r35) in let r36 = run_case(l36, 36, 28, 0) in
  let l37 = load_c37(r36) in let r37 = run_case(l37, 37, 25, 0) in
  let l38 = load_c38(r37) in let r38 = run_case(l38, 38, 11, 0) in
  let l39 = load_c39(r38) in let r39 = run_case(l39, 39, 24, 0) in
  let l40 = load_c40(r39) in let r40 = run_case(l40, 40, 13, 0) in
  let l41 = load_c41(r40) in let r41 = run_case(l41, 41, 13, 0) in
  let l42 = load_c42(r41) in let r42 = run_case(l42, 42, 13, 0) in
  let l43 = load_c43(r42) in let r43 = run_case(l43, 43, 12, 0) in
  let l44 = load_c44(r43) in let r44 = run_case(l44, 44, 14, 0) in
  let l45 = load_c45(r44) in let r45 = run_case(l45, 45, 19, 0) in
  let l46 = load_c46(r45) in let r46 = run_case(l46, 46, 13, 0) in
  let l47 = load_c47(r46) in let r47 = run_case(l47, 47, 14, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
