// Standalone pure-GS zero-libc UnJS Nitro server toolkit JSON config validator
// Subsystem: selfhost-pure-gs/integrations/nitro-json-cfg-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..47     per-test pass flags (48 tests: 20 valid, 28 invalid)
//   60        passed count
//   61        total count (48)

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
  kid == 0 ? 1 :
  kid == 1 ? 2 :
  kid == 2 ? 4 :
  kid == 3 ? 8 :
  kid == 4 ? 16 :
  kid == 5 ? 32 :
  kid == 6 ? 64 :
  kid == 7 ? 128 :
  kid == 8 ? 256 :
  kid == 9 ? 512 :
  kid == 10 ? 1024 :
  kid == 11 ? 2048 :
  0;

fn key_type(kid:int) -> int =
  kid == 0 ? 1 :
  kid == 1 ? 1 :
  kid == 2 ? 3 :
  kid == 3 ? 3 :
  kid == 4 ? 3 :
  kid == 5 ? 4 :
  kid == 6 ? 4 :
  kid == 7 ? 4 :
  kid == 8 ? 3 :
  kid == 9 ? 1 :
  kid == 10 ? 3 :
  kid == 11 ? 2 :
  0;

fn match_key(s:ints, len:int) -> int =
  (len == 7 && r(s, 128) == 36 && r(s, 129) == 115 && r(s, 130) == 99 && r(s, 131) == 104 && r(s, 132) == 101 && r(s, 133) == 109 && r(s, 134) == 97) ? 0 :
  (len == 6 && r(s, 128) == 112 && r(s, 129) == 114 && r(s, 130) == 101 && r(s, 131) == 115 && r(s, 132) == 101 && r(s, 133) == 116) ? 1 :
  (len == 10 && r(s, 128) == 114 && r(s, 129) == 111 && r(s, 130) == 117 && r(s, 131) == 116 && r(s, 132) == 101 && r(s, 133) == 82 && r(s, 134) == 117 && r(s, 135) == 108 && r(s, 136) == 101 && r(s, 137) == 115) ? 2 :
  (len == 7 && r(s, 128) == 115 && r(s, 129) == 116 && r(s, 130) == 111 && r(s, 131) == 114 && r(s, 132) == 97 && r(s, 133) == 103 && r(s, 134) == 101) ? 3 :
  (len == 13 && r(s, 128) == 114 && r(s, 129) == 117 && r(s, 130) == 110 && r(s, 131) == 116 && r(s, 132) == 105 && r(s, 133) == 109 && r(s, 134) == 101 && r(s, 135) == 67 && r(s, 136) == 111 && r(s, 137) == 110 && r(s, 138) == 102 && r(s, 139) == 105 && r(s, 140) == 103) ? 4 :
  (len == 8 && r(s, 128) == 104 && r(s, 129) == 97 && r(s, 130) == 110 && r(s, 131) == 100 && r(s, 132) == 108 && r(s, 133) == 101 && r(s, 134) == 114 && r(s, 135) == 115) ? 5 :
  (len == 7 && r(s, 128) == 112 && r(s, 129) == 108 && r(s, 130) == 117 && r(s, 131) == 103 && r(s, 132) == 105 && r(s, 133) == 110 && r(s, 134) == 115) ? 6 :
  (len == 7 && r(s, 128) == 109 && r(s, 129) == 111 && r(s, 130) == 100 && r(s, 131) == 117 && r(s, 132) == 108 && r(s, 133) == 101 && r(s, 134) == 115) ? 7 :
  (len == 7 && r(s, 128) == 105 && r(s, 129) == 109 && r(s, 130) == 112 && r(s, 131) == 111 && r(s, 132) == 114 && r(s, 133) == 116 && r(s, 134) == 115) ? 8 :
  (len == 17 && r(s, 128) == 99 && r(s, 129) == 111 && r(s, 130) == 109 && r(s, 131) == 112 && r(s, 132) == 97 && r(s, 133) == 116 && r(s, 134) == 105 && r(s, 135) == 98 && r(s, 136) == 105 && r(s, 137) == 108 && r(s, 138) == 105 && r(s, 139) == 116 && r(s, 140) == 121 && r(s, 141) == 68 && r(s, 142) == 97 && r(s, 143) == 116 && r(s, 144) == 101) ? 9 :
  (len == 12 && r(s, 128) == 101 && r(s, 129) == 120 && r(s, 130) == 112 && r(s, 131) == 101 && r(s, 132) == 114 && r(s, 133) == 105 && r(s, 134) == 109 && r(s, 135) == 101 && r(s, 136) == 110 && r(s, 137) == 116 && r(s, 138) == 97 && r(s, 139) == 108) ? 10 :
  (len == 6 && r(s, 128) == 116 && r(s, 129) == 105 && r(s, 130) == 109 && r(s, 131) == 105 && r(s, 132) == 110 && r(s, 133) == 103) ? 11 :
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
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 36) in
  let b3 = w(b2, 259, 115) in
  let b4 = w(b3, 260, 99) in
  let b5 = w(b4, 261, 104) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 109) in
  let b8 = w(b7, 264, 97) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 34) in
  let b12 = w(b11, 268, 104) in
  let b13 = w(b12, 269, 116) in
  let b14 = w(b13, 270, 116) in
  let b15 = w(b14, 271, 112) in
  let b16 = w(b15, 272, 115) in
  let b17 = w(b16, 273, 58) in
  let b18 = w(b17, 274, 47) in
  let b19 = w(b18, 275, 47) in
  let b20 = w(b19, 276, 110) in
  let b21 = w(b20, 277, 105) in
  let b22 = w(b21, 278, 116) in
  let b23 = w(b22, 279, 114) in
  let b24 = w(b23, 280, 111) in
  let b25 = w(b24, 281, 46) in
  let b26 = w(b25, 282, 117) in
  let b27 = w(b26, 283, 110) in
  let b28 = w(b27, 284, 106) in
  let b29 = w(b28, 285, 115) in
  let b30 = w(b29, 286, 46) in
  let b31 = w(b30, 287, 105) in
  let b32 = w(b31, 288, 111) in
  let b33 = w(b32, 289, 47) in
  let b34 = w(b33, 290, 115) in
  let b35 = w(b34, 291, 99) in
  let b36 = w(b35, 292, 104) in
  let b37 = w(b36, 293, 101) in
  let b38 = w(b37, 294, 109) in
  let b39 = w(b38, 295, 97) in
  let b40 = w(b39, 296, 46) in
  let b41 = w(b40, 297, 106) in
  let b42 = w(b41, 298, 115) in
  let b43 = w(b42, 299, 111) in
  let b44 = w(b43, 300, 110) in
  let b45 = w(b44, 301, 34) in
  let b46 = w(b45, 302, 125) in
  b46;

fn load_c1(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 114) in
  let b4 = w(b3, 260, 101) in
  let b5 = w(b4, 261, 115) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 34) in
  let b11 = w(b10, 267, 110) in
  let b12 = w(b11, 268, 111) in
  let b13 = w(b12, 269, 100) in
  let b14 = w(b13, 270, 101) in
  let b15 = w(b14, 271, 45) in
  let b16 = w(b15, 272, 115) in
  let b17 = w(b16, 273, 101) in
  let b18 = w(b17, 274, 114) in
  let b19 = w(b18, 275, 118) in
  let b20 = w(b19, 276, 101) in
  let b21 = w(b20, 277, 114) in
  let b22 = w(b21, 278, 34) in
  let b23 = w(b22, 279, 125) in
  b23;

fn load_c2(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 114) in
  let b4 = w(b3, 260, 101) in
  let b5 = w(b4, 261, 115) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 34) in
  let b11 = w(b10, 267, 99) in
  let b12 = w(b11, 268, 108) in
  let b13 = w(b12, 269, 111) in
  let b14 = w(b13, 270, 117) in
  let b15 = w(b14, 271, 100) in
  let b16 = w(b15, 272, 102) in
  let b17 = w(b16, 273, 108) in
  let b18 = w(b17, 274, 97) in
  let b19 = w(b18, 275, 114) in
  let b20 = w(b19, 276, 101) in
  let b21 = w(b20, 277, 45) in
  let b22 = w(b21, 278, 112) in
  let b23 = w(b22, 279, 97) in
  let b24 = w(b23, 280, 103) in
  let b25 = w(b24, 281, 101) in
  let b26 = w(b25, 282, 115) in
  let b27 = w(b26, 283, 34) in
  let b28 = w(b27, 284, 125) in
  b28;

fn load_c3(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 99) in
  let b3 = w(b2, 259, 111) in
  let b4 = w(b3, 260, 109) in
  let b5 = w(b4, 261, 112) in
  let b6 = w(b5, 262, 97) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 105) in
  let b9 = w(b8, 265, 98) in
  let b10 = w(b9, 266, 105) in
  let b11 = w(b10, 267, 108) in
  let b12 = w(b11, 268, 105) in
  let b13 = w(b12, 269, 116) in
  let b14 = w(b13, 270, 121) in
  let b15 = w(b14, 271, 68) in
  let b16 = w(b15, 272, 97) in
  let b17 = w(b16, 273, 116) in
  let b18 = w(b17, 274, 101) in
  let b19 = w(b18, 275, 34) in
  let b20 = w(b19, 276, 58) in
  let b21 = w(b20, 277, 34) in
  let b22 = w(b21, 278, 50) in
  let b23 = w(b22, 279, 48) in
  let b24 = w(b23, 280, 50) in
  let b25 = w(b24, 281, 54) in
  let b26 = w(b25, 282, 45) in
  let b27 = w(b26, 283, 48) in
  let b28 = w(b27, 284, 49) in
  let b29 = w(b28, 285, 45) in
  let b30 = w(b29, 286, 48) in
  let b31 = w(b30, 287, 49) in
  let b32 = w(b31, 288, 34) in
  let b33 = w(b32, 289, 125) in
  b33;

fn load_c4(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 116) in
  let b3 = w(b2, 259, 105) in
  let b4 = w(b3, 260, 109) in
  let b5 = w(b4, 261, 105) in
  let b6 = w(b5, 262, 110) in
  let b7 = w(b6, 263, 103) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 116) in
  let b11 = w(b10, 267, 114) in
  let b12 = w(b11, 268, 117) in
  let b13 = w(b12, 269, 101) in
  let b14 = w(b13, 270, 125) in
  b14;

fn load_c5(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 116) in
  let b3 = w(b2, 259, 105) in
  let b4 = w(b3, 260, 109) in
  let b5 = w(b4, 261, 105) in
  let b6 = w(b5, 262, 110) in
  let b7 = w(b6, 263, 103) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 102) in
  let b11 = w(b10, 267, 97) in
  let b12 = w(b11, 268, 108) in
  let b13 = w(b12, 269, 115) in
  let b14 = w(b13, 270, 101) in
  let b15 = w(b14, 271, 125) in
  b15;

fn load_c6(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 114) in
  let b3 = w(b2, 259, 111) in
  let b4 = w(b3, 260, 117) in
  let b5 = w(b4, 261, 116) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 82) in
  let b8 = w(b7, 264, 117) in
  let b9 = w(b8, 265, 108) in
  let b10 = w(b9, 266, 101) in
  let b11 = w(b10, 267, 115) in
  let b12 = w(b11, 268, 34) in
  let b13 = w(b12, 269, 58) in
  let b14 = w(b13, 270, 123) in
  let b15 = w(b14, 271, 34) in
  let b16 = w(b15, 272, 47) in
  let b17 = w(b16, 273, 97) in
  let b18 = w(b17, 274, 112) in
  let b19 = w(b18, 275, 105) in
  let b20 = w(b19, 276, 47) in
  let b21 = w(b20, 277, 42) in
  let b22 = w(b21, 278, 42) in
  let b23 = w(b22, 279, 34) in
  let b24 = w(b23, 280, 58) in
  let b25 = w(b24, 281, 123) in
  let b26 = w(b25, 282, 34) in
  let b27 = w(b26, 283, 99) in
  let b28 = w(b27, 284, 111) in
  let b29 = w(b28, 285, 114) in
  let b30 = w(b29, 286, 115) in
  let b31 = w(b30, 287, 34) in
  let b32 = w(b31, 288, 58) in
  let b33 = w(b32, 289, 116) in
  let b34 = w(b33, 290, 114) in
  let b35 = w(b34, 291, 117) in
  let b36 = w(b35, 292, 101) in
  let b37 = w(b36, 293, 125) in
  let b38 = w(b37, 294, 125) in
  let b39 = w(b38, 295, 125) in
  b39;

fn load_c7(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 115) in
  let b3 = w(b2, 259, 116) in
  let b4 = w(b3, 260, 111) in
  let b5 = w(b4, 261, 114) in
  let b6 = w(b5, 262, 97) in
  let b7 = w(b6, 263, 103) in
  let b8 = w(b7, 264, 101) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 123) in
  let b12 = w(b11, 268, 34) in
  let b13 = w(b12, 269, 114) in
  let b14 = w(b13, 270, 101) in
  let b15 = w(b14, 271, 100) in
  let b16 = w(b15, 272, 105) in
  let b17 = w(b16, 273, 115) in
  let b18 = w(b17, 274, 34) in
  let b19 = w(b18, 275, 58) in
  let b20 = w(b19, 276, 123) in
  let b21 = w(b20, 277, 34) in
  let b22 = w(b21, 278, 100) in
  let b23 = w(b22, 279, 114) in
  let b24 = w(b23, 280, 105) in
  let b25 = w(b24, 281, 118) in
  let b26 = w(b25, 282, 101) in
  let b27 = w(b26, 283, 114) in
  let b28 = w(b27, 284, 34) in
  let b29 = w(b28, 285, 58) in
  let b30 = w(b29, 286, 34) in
  let b31 = w(b30, 287, 114) in
  let b32 = w(b31, 288, 101) in
  let b33 = w(b32, 289, 100) in
  let b34 = w(b33, 290, 105) in
  let b35 = w(b34, 291, 115) in
  let b36 = w(b35, 292, 34) in
  let b37 = w(b36, 293, 125) in
  let b38 = w(b37, 294, 125) in
  let b39 = w(b38, 295, 125) in
  b39;

fn load_c8(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 114) in
  let b3 = w(b2, 259, 117) in
  let b4 = w(b3, 260, 110) in
  let b5 = w(b4, 261, 116) in
  let b6 = w(b5, 262, 105) in
  let b7 = w(b6, 263, 109) in
  let b8 = w(b7, 264, 101) in
  let b9 = w(b8, 265, 67) in
  let b10 = w(b9, 266, 111) in
  let b11 = w(b10, 267, 110) in
  let b12 = w(b11, 268, 102) in
  let b13 = w(b12, 269, 105) in
  let b14 = w(b13, 270, 103) in
  let b15 = w(b14, 271, 34) in
  let b16 = w(b15, 272, 58) in
  let b17 = w(b16, 273, 123) in
  let b18 = w(b17, 274, 34) in
  let b19 = w(b18, 275, 97) in
  let b20 = w(b19, 276, 112) in
  let b21 = w(b20, 277, 105) in
  let b22 = w(b21, 278, 75) in
  let b23 = w(b22, 279, 101) in
  let b24 = w(b23, 280, 121) in
  let b25 = w(b24, 281, 34) in
  let b26 = w(b25, 282, 58) in
  let b27 = w(b26, 283, 34) in
  let b28 = w(b27, 284, 115) in
  let b29 = w(b28, 285, 101) in
  let b30 = w(b29, 286, 99) in
  let b31 = w(b30, 287, 114) in
  let b32 = w(b31, 288, 101) in
  let b33 = w(b32, 289, 116) in
  let b34 = w(b33, 290, 34) in
  let b35 = w(b34, 291, 125) in
  let b36 = w(b35, 292, 125) in
  b36;

fn load_c9(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 104) in
  let b3 = w(b2, 259, 97) in
  let b4 = w(b3, 260, 110) in
  let b5 = w(b4, 261, 100) in
  let b6 = w(b5, 262, 108) in
  let b7 = w(b6, 263, 101) in
  let b8 = w(b7, 264, 114) in
  let b9 = w(b8, 265, 115) in
  let b10 = w(b9, 266, 34) in
  let b11 = w(b10, 267, 58) in
  let b12 = w(b11, 268, 91) in
  let b13 = w(b12, 269, 93) in
  let b14 = w(b13, 270, 125) in
  b14;

fn load_c10(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 104) in
  let b3 = w(b2, 259, 97) in
  let b4 = w(b3, 260, 110) in
  let b5 = w(b4, 261, 100) in
  let b6 = w(b5, 262, 108) in
  let b7 = w(b6, 263, 101) in
  let b8 = w(b7, 264, 114) in
  let b9 = w(b8, 265, 115) in
  let b10 = w(b9, 266, 34) in
  let b11 = w(b10, 267, 58) in
  let b12 = w(b11, 268, 91) in
  let b13 = w(b12, 269, 123) in
  let b14 = w(b13, 270, 34) in
  let b15 = w(b14, 271, 114) in
  let b16 = w(b15, 272, 111) in
  let b17 = w(b16, 273, 117) in
  let b18 = w(b17, 274, 116) in
  let b19 = w(b18, 275, 101) in
  let b20 = w(b19, 276, 34) in
  let b21 = w(b20, 277, 58) in
  let b22 = w(b21, 278, 34) in
  let b23 = w(b22, 279, 47) in
  let b24 = w(b23, 280, 104) in
  let b25 = w(b24, 281, 101) in
  let b26 = w(b25, 282, 97) in
  let b27 = w(b26, 283, 108) in
  let b28 = w(b27, 284, 116) in
  let b29 = w(b28, 285, 104) in
  let b30 = w(b29, 286, 34) in
  let b31 = w(b30, 287, 44) in
  let b32 = w(b31, 288, 34) in
  let b33 = w(b32, 289, 104) in
  let b34 = w(b33, 290, 97) in
  let b35 = w(b34, 291, 110) in
  let b36 = w(b35, 292, 100) in
  let b37 = w(b36, 293, 108) in
  let b38 = w(b37, 294, 101) in
  let b39 = w(b38, 295, 114) in
  let b40 = w(b39, 296, 34) in
  let b41 = w(b40, 297, 58) in
  let b42 = w(b41, 298, 34) in
  let b43 = w(b42, 299, 46) in
  let b44 = w(b43, 300, 47) in
  let b45 = w(b44, 301, 104) in
  let b46 = w(b45, 302, 46) in
  let b47 = w(b46, 303, 116) in
  let b48 = w(b47, 304, 115) in
  let b49 = w(b48, 305, 34) in
  let b50 = w(b49, 306, 125) in
  let b51 = w(b50, 307, 93) in
  let b52 = w(b51, 308, 125) in
  b52;

fn load_c11(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 108) in
  let b4 = w(b3, 260, 117) in
  let b5 = w(b4, 261, 103) in
  let b6 = w(b5, 262, 105) in
  let b7 = w(b6, 263, 110) in
  let b8 = w(b7, 264, 115) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 91) in
  let b12 = w(b11, 268, 93) in
  let b13 = w(b12, 269, 125) in
  b13;

fn load_c12(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 108) in
  let b4 = w(b3, 260, 117) in
  let b5 = w(b4, 261, 103) in
  let b6 = w(b5, 262, 105) in
  let b7 = w(b6, 263, 110) in
  let b8 = w(b7, 264, 115) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 91) in
  let b12 = w(b11, 268, 34) in
  let b13 = w(b12, 269, 46) in
  let b14 = w(b13, 270, 47) in
  let b15 = w(b14, 271, 112) in
  let b16 = w(b15, 272, 108) in
  let b17 = w(b16, 273, 117) in
  let b18 = w(b17, 274, 103) in
  let b19 = w(b18, 275, 105) in
  let b20 = w(b19, 276, 110) in
  let b21 = w(b20, 277, 115) in
  let b22 = w(b21, 278, 47) in
  let b23 = w(b22, 279, 105) in
  let b24 = w(b23, 280, 110) in
  let b25 = w(b24, 281, 105) in
  let b26 = w(b25, 282, 116) in
  let b27 = w(b26, 283, 46) in
  let b28 = w(b27, 284, 116) in
  let b29 = w(b28, 285, 115) in
  let b30 = w(b29, 286, 34) in
  let b31 = w(b30, 287, 93) in
  let b32 = w(b31, 288, 125) in
  b32;

fn load_c13(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 109) in
  let b3 = w(b2, 259, 111) in
  let b4 = w(b3, 260, 100) in
  let b5 = w(b4, 261, 117) in
  let b6 = w(b5, 262, 108) in
  let b7 = w(b6, 263, 101) in
  let b8 = w(b7, 264, 115) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 91) in
  let b12 = w(b11, 268, 34) in
  let b13 = w(b12, 269, 46) in
  let b14 = w(b13, 270, 47) in
  let b15 = w(b14, 271, 109) in
  let b16 = w(b15, 272, 111) in
  let b17 = w(b16, 273, 100) in
  let b18 = w(b17, 274, 46) in
  let b19 = w(b18, 275, 116) in
  let b20 = w(b19, 276, 115) in
  let b21 = w(b20, 277, 34) in
  let b22 = w(b21, 278, 93) in
  let b23 = w(b22, 279, 125) in
  b23;

fn load_c14(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 105) in
  let b3 = w(b2, 259, 109) in
  let b4 = w(b3, 260, 112) in
  let b5 = w(b4, 261, 111) in
  let b6 = w(b5, 262, 114) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 115) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 123) in
  let b12 = w(b11, 268, 34) in
  let b13 = w(b12, 269, 100) in
  let b14 = w(b13, 270, 105) in
  let b15 = w(b14, 271, 114) in
  let b16 = w(b15, 272, 115) in
  let b17 = w(b16, 273, 34) in
  let b18 = w(b17, 274, 58) in
  let b19 = w(b18, 275, 91) in
  let b20 = w(b19, 276, 34) in
  let b21 = w(b20, 277, 46) in
  let b22 = w(b21, 278, 47) in
  let b23 = w(b22, 279, 117) in
  let b24 = w(b23, 280, 116) in
  let b25 = w(b24, 281, 105) in
  let b26 = w(b25, 282, 108) in
  let b27 = w(b26, 283, 115) in
  let b28 = w(b27, 284, 34) in
  let b29 = w(b28, 285, 93) in
  let b30 = w(b29, 286, 125) in
  let b31 = w(b30, 287, 125) in
  b31;

fn load_c15(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 101) in
  let b3 = w(b2, 259, 120) in
  let b4 = w(b3, 260, 112) in
  let b5 = w(b4, 261, 101) in
  let b6 = w(b5, 262, 114) in
  let b7 = w(b6, 263, 105) in
  let b8 = w(b7, 264, 109) in
  let b9 = w(b8, 265, 101) in
  let b10 = w(b9, 266, 110) in
  let b11 = w(b10, 267, 116) in
  let b12 = w(b11, 268, 97) in
  let b13 = w(b12, 269, 108) in
  let b14 = w(b13, 270, 34) in
  let b15 = w(b14, 271, 58) in
  let b16 = w(b15, 272, 123) in
  let b17 = w(b16, 273, 34) in
  let b18 = w(b17, 274, 111) in
  let b19 = w(b18, 275, 112) in
  let b20 = w(b19, 276, 101) in
  let b21 = w(b20, 277, 110) in
  let b22 = w(b21, 278, 65) in
  let b23 = w(b22, 279, 80) in
  let b24 = w(b23, 280, 73) in
  let b25 = w(b24, 281, 34) in
  let b26 = w(b25, 282, 58) in
  let b27 = w(b26, 283, 116) in
  let b28 = w(b27, 284, 114) in
  let b29 = w(b28, 285, 117) in
  let b30 = w(b29, 286, 101) in
  let b31 = w(b30, 287, 125) in
  let b32 = w(b31, 288, 125) in
  b32;

fn load_c16(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 114) in
  let b4 = w(b3, 260, 101) in
  let b5 = w(b4, 261, 115) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 34) in
  let b11 = w(b10, 267, 118) in
  let b12 = w(b11, 268, 101) in
  let b13 = w(b12, 269, 114) in
  let b14 = w(b13, 270, 99) in
  let b15 = w(b14, 271, 101) in
  let b16 = w(b15, 272, 108) in
  let b17 = w(b16, 273, 34) in
  let b18 = w(b17, 274, 44) in
  let b19 = w(b18, 275, 34) in
  let b20 = w(b19, 276, 116) in
  let b21 = w(b20, 277, 105) in
  let b22 = w(b21, 278, 109) in
  let b23 = w(b22, 279, 105) in
  let b24 = w(b23, 280, 110) in
  let b25 = w(b24, 281, 103) in
  let b26 = w(b25, 282, 34) in
  let b27 = w(b26, 283, 58) in
  let b28 = w(b27, 284, 116) in
  let b29 = w(b28, 285, 114) in
  let b30 = w(b29, 286, 117) in
  let b31 = w(b30, 287, 101) in
  let b32 = w(b31, 288, 44) in
  let b33 = w(b32, 289, 34) in
  let b34 = w(b33, 290, 99) in
  let b35 = w(b34, 291, 111) in
  let b36 = w(b35, 292, 109) in
  let b37 = w(b36, 293, 112) in
  let b38 = w(b37, 294, 97) in
  let b39 = w(b38, 295, 116) in
  let b40 = w(b39, 296, 105) in
  let b41 = w(b40, 297, 98) in
  let b42 = w(b41, 298, 105) in
  let b43 = w(b42, 299, 108) in
  let b44 = w(b43, 300, 105) in
  let b45 = w(b44, 301, 116) in
  let b46 = w(b45, 302, 121) in
  let b47 = w(b46, 303, 68) in
  let b48 = w(b47, 304, 97) in
  let b49 = w(b48, 305, 116) in
  let b50 = w(b49, 306, 101) in
  let b51 = w(b50, 307, 34) in
  let b52 = w(b51, 308, 58) in
  let b53 = w(b52, 309, 34) in
  let b54 = w(b53, 310, 50) in
  let b55 = w(b54, 311, 48) in
  let b56 = w(b55, 312, 50) in
  let b57 = w(b56, 313, 54) in
  let b58 = w(b57, 314, 45) in
  let b59 = w(b58, 315, 48) in
  let b60 = w(b59, 316, 54) in
  let b61 = w(b60, 317, 45) in
  let b62 = w(b61, 318, 48) in
  let b63 = w(b62, 319, 49) in
  let b64 = w(b63, 320, 34) in
  let b65 = w(b64, 321, 125) in
  b65;

fn load_c17(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 36) in
  let b3 = w(b2, 259, 115) in
  let b4 = w(b3, 260, 99) in
  let b5 = w(b4, 261, 104) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 109) in
  let b8 = w(b7, 264, 97) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 34) in
  let b12 = w(b11, 268, 104) in
  let b13 = w(b12, 269, 116) in
  let b14 = w(b13, 270, 116) in
  let b15 = w(b14, 271, 112) in
  let b16 = w(b15, 272, 115) in
  let b17 = w(b16, 273, 58) in
  let b18 = w(b17, 274, 47) in
  let b19 = w(b18, 275, 47) in
  let b20 = w(b19, 276, 110) in
  let b21 = w(b20, 277, 105) in
  let b22 = w(b21, 278, 116) in
  let b23 = w(b22, 279, 114) in
  let b24 = w(b23, 280, 111) in
  let b25 = w(b24, 281, 46) in
  let b26 = w(b25, 282, 117) in
  let b27 = w(b26, 283, 110) in
  let b28 = w(b27, 284, 106) in
  let b29 = w(b28, 285, 115) in
  let b30 = w(b29, 286, 46) in
  let b31 = w(b30, 287, 105) in
  let b32 = w(b31, 288, 111) in
  let b33 = w(b32, 289, 47) in
  let b34 = w(b33, 290, 115) in
  let b35 = w(b34, 291, 46) in
  let b36 = w(b35, 292, 106) in
  let b37 = w(b36, 293, 115) in
  let b38 = w(b37, 294, 111) in
  let b39 = w(b38, 295, 110) in
  let b40 = w(b39, 296, 34) in
  let b41 = w(b40, 297, 44) in
  let b42 = w(b41, 298, 34) in
  let b43 = w(b42, 299, 112) in
  let b44 = w(b43, 300, 108) in
  let b45 = w(b44, 301, 117) in
  let b46 = w(b45, 302, 103) in
  let b47 = w(b46, 303, 105) in
  let b48 = w(b47, 304, 110) in
  let b49 = w(b48, 305, 115) in
  let b50 = w(b49, 306, 34) in
  let b51 = w(b50, 307, 58) in
  let b52 = w(b51, 308, 91) in
  let b53 = w(b52, 309, 34) in
  let b54 = w(b53, 310, 112) in
  let b55 = w(b54, 311, 49) in
  let b56 = w(b55, 312, 34) in
  let b57 = w(b56, 313, 93) in
  let b58 = w(b57, 314, 44) in
  let b59 = w(b58, 315, 34) in
  let b60 = w(b59, 316, 109) in
  let b61 = w(b60, 317, 111) in
  let b62 = w(b61, 318, 100) in
  let b63 = w(b62, 319, 117) in
  let b64 = w(b63, 320, 108) in
  let b65 = w(b64, 321, 101) in
  let b66 = w(b65, 322, 115) in
  let b67 = w(b66, 323, 34) in
  let b68 = w(b67, 324, 58) in
  let b69 = w(b68, 325, 91) in
  let b70 = w(b69, 326, 93) in
  let b71 = w(b70, 327, 125) in
  b71;

fn load_c18(s:ints) -> ints =
  let b0 = w(s, 256, 32) in
  let b1 = w(b0, 257, 32) in
  let b2 = w(b1, 258, 123) in
  let b3 = w(b2, 259, 10) in
  let b4 = w(b3, 260, 32) in
  let b5 = w(b4, 261, 32) in
  let b6 = w(b5, 262, 34) in
  let b7 = w(b6, 263, 112) in
  let b8 = w(b7, 264, 114) in
  let b9 = w(b8, 265, 101) in
  let b10 = w(b9, 266, 115) in
  let b11 = w(b10, 267, 101) in
  let b12 = w(b11, 268, 116) in
  let b13 = w(b12, 269, 34) in
  let b14 = w(b13, 270, 58) in
  let b15 = w(b14, 271, 32) in
  let b16 = w(b15, 272, 34) in
  let b17 = w(b16, 273, 110) in
  let b18 = w(b17, 274, 111) in
  let b19 = w(b18, 275, 100) in
  let b20 = w(b19, 276, 101) in
  let b21 = w(b20, 277, 92) in
  let b22 = w(b21, 278, 47) in
  let b23 = w(b22, 279, 115) in
  let b24 = w(b23, 280, 101) in
  let b25 = w(b24, 281, 114) in
  let b26 = w(b25, 282, 118) in
  let b27 = w(b26, 283, 101) in
  let b28 = w(b27, 284, 114) in
  let b29 = w(b28, 285, 34) in
  let b30 = w(b29, 286, 44) in
  let b31 = w(b30, 287, 10) in
  let b32 = w(b31, 288, 32) in
  let b33 = w(b32, 289, 32) in
  let b34 = w(b33, 290, 34) in
  let b35 = w(b34, 291, 116) in
  let b36 = w(b35, 292, 105) in
  let b37 = w(b36, 293, 109) in
  let b38 = w(b37, 294, 105) in
  let b39 = w(b38, 295, 110) in
  let b40 = w(b39, 296, 103) in
  let b41 = w(b40, 297, 34) in
  let b42 = w(b41, 298, 58) in
  let b43 = w(b42, 299, 32) in
  let b44 = w(b43, 300, 102) in
  let b45 = w(b44, 301, 97) in
  let b46 = w(b45, 302, 108) in
  let b47 = w(b46, 303, 115) in
  let b48 = w(b47, 304, 101) in
  let b49 = w(b48, 305, 44) in
  let b50 = w(b49, 306, 10) in
  let b51 = w(b50, 307, 32) in
  let b52 = w(b51, 308, 32) in
  let b53 = w(b52, 309, 34) in
  let b54 = w(b53, 310, 112) in
  let b55 = w(b54, 311, 108) in
  let b56 = w(b55, 312, 117) in
  let b57 = w(b56, 313, 103) in
  let b58 = w(b57, 314, 105) in
  let b59 = w(b58, 315, 110) in
  let b60 = w(b59, 316, 115) in
  let b61 = w(b60, 317, 34) in
  let b62 = w(b61, 318, 58) in
  let b63 = w(b62, 319, 32) in
  let b64 = w(b63, 320, 91) in
  let b65 = w(b64, 321, 34) in
  let b66 = w(b65, 322, 112) in
  let b67 = w(b66, 323, 49) in
  let b68 = w(b67, 324, 34) in
  let b69 = w(b68, 325, 44) in
  let b70 = w(b69, 326, 32) in
  let b71 = w(b70, 327, 34) in
  let b72 = w(b71, 328, 112) in
  let b73 = w(b72, 329, 50) in
  let b74 = w(b73, 330, 34) in
  let b75 = w(b74, 331, 93) in
  let b76 = w(b75, 332, 10) in
  let b77 = w(b76, 333, 125) in
  let b78 = w(b77, 334, 32) in
  let b79 = w(b78, 335, 32) in
  b79;

fn load_c19(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 114) in
  let b3 = w(b2, 259, 111) in
  let b4 = w(b3, 260, 117) in
  let b5 = w(b4, 261, 116) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 82) in
  let b8 = w(b7, 264, 117) in
  let b9 = w(b8, 265, 108) in
  let b10 = w(b9, 266, 101) in
  let b11 = w(b10, 267, 115) in
  let b12 = w(b11, 268, 34) in
  let b13 = w(b12, 269, 58) in
  let b14 = w(b13, 270, 123) in
  let b15 = w(b14, 271, 125) in
  let b16 = w(b15, 272, 44) in
  let b17 = w(b16, 273, 34) in
  let b18 = w(b17, 274, 115) in
  let b19 = w(b18, 275, 116) in
  let b20 = w(b19, 276, 111) in
  let b21 = w(b20, 277, 114) in
  let b22 = w(b21, 278, 97) in
  let b23 = w(b22, 279, 103) in
  let b24 = w(b23, 280, 101) in
  let b25 = w(b24, 281, 34) in
  let b26 = w(b25, 282, 58) in
  let b27 = w(b26, 283, 123) in
  let b28 = w(b27, 284, 125) in
  let b29 = w(b28, 285, 44) in
  let b30 = w(b29, 286, 34) in
  let b31 = w(b30, 287, 114) in
  let b32 = w(b31, 288, 117) in
  let b33 = w(b32, 289, 110) in
  let b34 = w(b33, 290, 116) in
  let b35 = w(b34, 291, 105) in
  let b36 = w(b35, 292, 109) in
  let b37 = w(b36, 293, 101) in
  let b38 = w(b37, 294, 67) in
  let b39 = w(b38, 295, 111) in
  let b40 = w(b39, 296, 110) in
  let b41 = w(b40, 297, 102) in
  let b42 = w(b41, 298, 105) in
  let b43 = w(b42, 299, 103) in
  let b44 = w(b43, 300, 34) in
  let b45 = w(b44, 301, 58) in
  let b46 = w(b45, 302, 123) in
  let b47 = w(b46, 303, 125) in
  let b48 = w(b47, 304, 44) in
  let b49 = w(b48, 305, 34) in
  let b50 = w(b49, 306, 101) in
  let b51 = w(b50, 307, 120) in
  let b52 = w(b51, 308, 112) in
  let b53 = w(b52, 309, 101) in
  let b54 = w(b53, 310, 114) in
  let b55 = w(b54, 311, 105) in
  let b56 = w(b55, 312, 109) in
  let b57 = w(b56, 313, 101) in
  let b58 = w(b57, 314, 110) in
  let b59 = w(b58, 315, 116) in
  let b60 = w(b59, 316, 97) in
  let b61 = w(b60, 317, 108) in
  let b62 = w(b61, 318, 34) in
  let b63 = w(b62, 319, 58) in
  let b64 = w(b63, 320, 123) in
  let b65 = w(b64, 321, 125) in
  let b66 = w(b65, 322, 125) in
  b66;

fn load_c20(s:ints) -> ints = s;

fn load_c21(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 125) in
  b1;

fn load_c22(s:ints) -> ints =
  let b0 = w(s, 256, 91) in
  let b1 = w(b0, 257, 93) in
  b1;

fn load_c23(s:ints) -> ints =
  let b0 = w(s, 256, 34) in
  let b1 = w(b0, 257, 104) in
  let b2 = w(b1, 258, 101) in
  let b3 = w(b2, 259, 108) in
  let b4 = w(b3, 260, 108) in
  let b5 = w(b4, 261, 111) in
  let b6 = w(b5, 262, 34) in
  b6;

fn load_c24(s:ints) -> ints =
  let b0 = w(s, 256, 49) in
  let b1 = w(b0, 257, 50) in
  let b2 = w(b1, 258, 51) in
  b2;

fn load_c25(s:ints) -> ints =
  let b0 = w(s, 256, 116) in
  let b1 = w(b0, 257, 114) in
  let b2 = w(b1, 258, 117) in
  let b3 = w(b2, 259, 101) in
  b3;

fn load_c26(s:ints) -> ints =
  let b0 = w(s, 256, 110) in
  let b1 = w(b0, 257, 117) in
  let b2 = w(b1, 258, 108) in
  let b3 = w(b2, 259, 108) in
  b3;

fn load_c27(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 117) in
  let b3 = w(b2, 259, 110) in
  let b4 = w(b3, 260, 107) in
  let b5 = w(b4, 261, 110) in
  let b6 = w(b5, 262, 111) in
  let b7 = w(b6, 263, 119) in
  let b8 = w(b7, 264, 110) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 116) in
  let b12 = w(b11, 268, 114) in
  let b13 = w(b12, 269, 117) in
  let b14 = w(b13, 270, 101) in
  let b15 = w(b14, 271, 125) in
  b15;

fn load_c28(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 114) in
  let b4 = w(b3, 260, 101) in
  let b5 = w(b4, 261, 115) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 34) in
  let b11 = w(b10, 267, 110) in
  let b12 = w(b11, 268, 111) in
  let b13 = w(b12, 269, 100) in
  let b14 = w(b13, 270, 101) in
  let b15 = w(b14, 271, 34) in
  let b16 = w(b15, 272, 44) in
  let b17 = w(b16, 273, 34) in
  let b18 = w(b17, 274, 112) in
  let b19 = w(b18, 275, 114) in
  let b20 = w(b19, 276, 101) in
  let b21 = w(b20, 277, 115) in
  let b22 = w(b21, 278, 101) in
  let b23 = w(b22, 279, 116) in
  let b24 = w(b23, 280, 34) in
  let b25 = w(b24, 281, 58) in
  let b26 = w(b25, 282, 34) in
  let b27 = w(b26, 283, 118) in
  let b28 = w(b27, 284, 101) in
  let b29 = w(b28, 285, 114) in
  let b30 = w(b29, 286, 99) in
  let b31 = w(b30, 287, 101) in
  let b32 = w(b31, 288, 108) in
  let b33 = w(b32, 289, 34) in
  let b34 = w(b33, 290, 125) in
  b34;

fn load_c29(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 116) in
  let b3 = w(b2, 259, 105) in
  let b4 = w(b3, 260, 109) in
  let b5 = w(b4, 261, 105) in
  let b6 = w(b5, 262, 110) in
  let b7 = w(b6, 263, 103) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 116) in
  let b11 = w(b10, 267, 114) in
  let b12 = w(b11, 268, 117) in
  let b13 = w(b12, 269, 101) in
  let b14 = w(b13, 270, 44) in
  let b15 = w(b14, 271, 34) in
  let b16 = w(b15, 272, 116) in
  let b17 = w(b16, 273, 105) in
  let b18 = w(b17, 274, 109) in
  let b19 = w(b18, 275, 105) in
  let b20 = w(b19, 276, 110) in
  let b21 = w(b20, 277, 103) in
  let b22 = w(b21, 278, 34) in
  let b23 = w(b22, 279, 58) in
  let b24 = w(b23, 280, 102) in
  let b25 = w(b24, 281, 97) in
  let b26 = w(b25, 282, 108) in
  let b27 = w(b26, 283, 115) in
  let b28 = w(b27, 284, 101) in
  let b29 = w(b28, 285, 125) in
  b29;

fn load_c30(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 108) in
  let b4 = w(b3, 260, 117) in
  let b5 = w(b4, 261, 103) in
  let b6 = w(b5, 262, 105) in
  let b7 = w(b6, 263, 110) in
  let b8 = w(b7, 264, 115) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 91) in
  let b12 = w(b11, 268, 93) in
  let b13 = w(b12, 269, 44) in
  let b14 = w(b13, 270, 34) in
  let b15 = w(b14, 271, 112) in
  let b16 = w(b15, 272, 108) in
  let b17 = w(b16, 273, 117) in
  let b18 = w(b17, 274, 103) in
  let b19 = w(b18, 275, 105) in
  let b20 = w(b19, 276, 110) in
  let b21 = w(b20, 277, 115) in
  let b22 = w(b21, 278, 34) in
  let b23 = w(b22, 279, 58) in
  let b24 = w(b23, 280, 91) in
  let b25 = w(b24, 281, 93) in
  let b26 = w(b25, 282, 125) in
  b26;

fn load_c31(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 109) in
  let b3 = w(b2, 259, 111) in
  let b4 = w(b3, 260, 100) in
  let b5 = w(b4, 261, 117) in
  let b6 = w(b5, 262, 108) in
  let b7 = w(b6, 263, 101) in
  let b8 = w(b7, 264, 115) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 91) in
  let b12 = w(b11, 268, 93) in
  let b13 = w(b12, 269, 44) in
  let b14 = w(b13, 270, 34) in
  let b15 = w(b14, 271, 109) in
  let b16 = w(b15, 272, 111) in
  let b17 = w(b16, 273, 100) in
  let b18 = w(b17, 274, 117) in
  let b19 = w(b18, 275, 108) in
  let b20 = w(b19, 276, 101) in
  let b21 = w(b20, 277, 115) in
  let b22 = w(b21, 278, 34) in
  let b23 = w(b22, 279, 58) in
  let b24 = w(b23, 280, 91) in
  let b25 = w(b24, 281, 93) in
  let b26 = w(b25, 282, 125) in
  b26;

fn load_c32(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 114) in
  let b4 = w(b3, 260, 101) in
  let b5 = w(b4, 261, 115) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 34) in
  let b11 = w(b10, 267, 110) in
  let b12 = w(b11, 268, 111) in
  let b13 = w(b12, 269, 100) in
  let b14 = w(b13, 270, 101) in
  let b15 = w(b14, 271, 34) in
  let b16 = w(b15, 272, 44) in
  let b17 = w(b16, 273, 125) in
  b17;

fn load_c33(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 108) in
  let b4 = w(b3, 260, 117) in
  let b5 = w(b4, 261, 103) in
  let b6 = w(b5, 262, 105) in
  let b7 = w(b6, 263, 110) in
  let b8 = w(b7, 264, 115) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 91) in
  let b12 = w(b11, 268, 34) in
  let b13 = w(b12, 269, 97) in
  let b14 = w(b13, 270, 34) in
  let b15 = w(b14, 271, 44) in
  let b16 = w(b15, 272, 93) in
  let b17 = w(b16, 273, 125) in
  b17;

fn load_c34(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 115) in
  let b3 = w(b2, 259, 116) in
  let b4 = w(b3, 260, 111) in
  let b5 = w(b4, 261, 114) in
  let b6 = w(b5, 262, 97) in
  let b7 = w(b6, 263, 103) in
  let b8 = w(b7, 264, 101) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 123) in
  let b12 = w(b11, 268, 34) in
  let b13 = w(b12, 269, 97) in
  let b14 = w(b13, 270, 34) in
  let b15 = w(b14, 271, 58) in
  let b16 = w(b15, 272, 49) in
  let b17 = w(b16, 273, 44) in
  let b18 = w(b17, 274, 125) in
  let b19 = w(b18, 275, 125) in
  b19;

fn load_c35(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 36) in
  let b3 = w(b2, 259, 115) in
  let b4 = w(b3, 260, 99) in
  let b5 = w(b4, 261, 104) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 109) in
  let b8 = w(b7, 264, 97) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 49) in
  let b12 = w(b11, 268, 50) in
  let b13 = w(b12, 269, 51) in
  let b14 = w(b13, 270, 125) in
  b14;

fn load_c36(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 114) in
  let b4 = w(b3, 260, 101) in
  let b5 = w(b4, 261, 115) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 116) in
  let b11 = w(b10, 267, 114) in
  let b12 = w(b11, 268, 117) in
  let b13 = w(b12, 269, 101) in
  let b14 = w(b13, 270, 125) in
  b14;

fn load_c37(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 99) in
  let b3 = w(b2, 259, 111) in
  let b4 = w(b3, 260, 109) in
  let b5 = w(b4, 261, 112) in
  let b6 = w(b5, 262, 97) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 105) in
  let b9 = w(b8, 265, 98) in
  let b10 = w(b9, 266, 105) in
  let b11 = w(b10, 267, 108) in
  let b12 = w(b11, 268, 105) in
  let b13 = w(b12, 269, 116) in
  let b14 = w(b13, 270, 121) in
  let b15 = w(b14, 271, 68) in
  let b16 = w(b15, 272, 97) in
  let b17 = w(b16, 273, 116) in
  let b18 = w(b17, 274, 101) in
  let b19 = w(b18, 275, 34) in
  let b20 = w(b19, 276, 58) in
  let b21 = w(b20, 277, 50) in
  let b22 = w(b21, 278, 48) in
  let b23 = w(b22, 279, 50) in
  let b24 = w(b23, 280, 54) in
  let b25 = w(b24, 281, 125) in
  b25;

fn load_c38(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 116) in
  let b3 = w(b2, 259, 105) in
  let b4 = w(b3, 260, 109) in
  let b5 = w(b4, 261, 105) in
  let b6 = w(b5, 262, 110) in
  let b7 = w(b6, 263, 103) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 34) in
  let b11 = w(b10, 267, 121) in
  let b12 = w(b11, 268, 101) in
  let b13 = w(b12, 269, 115) in
  let b14 = w(b13, 270, 34) in
  let b15 = w(b14, 271, 125) in
  b15;

fn load_c39(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 114) in
  let b3 = w(b2, 259, 111) in
  let b4 = w(b3, 260, 117) in
  let b5 = w(b4, 261, 116) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 82) in
  let b8 = w(b7, 264, 117) in
  let b9 = w(b8, 265, 108) in
  let b10 = w(b9, 266, 101) in
  let b11 = w(b10, 267, 115) in
  let b12 = w(b11, 268, 34) in
  let b13 = w(b12, 269, 58) in
  let b14 = w(b13, 270, 91) in
  let b15 = w(b14, 271, 93) in
  let b16 = w(b15, 272, 125) in
  b16;

fn load_c40(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 115) in
  let b3 = w(b2, 259, 116) in
  let b4 = w(b3, 260, 111) in
  let b5 = w(b4, 261, 114) in
  let b6 = w(b5, 262, 97) in
  let b7 = w(b6, 263, 103) in
  let b8 = w(b7, 264, 101) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 91) in
  let b12 = w(b11, 268, 93) in
  let b13 = w(b12, 269, 125) in
  b13;

fn load_c41(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 114) in
  let b3 = w(b2, 259, 117) in
  let b4 = w(b3, 260, 110) in
  let b5 = w(b4, 261, 116) in
  let b6 = w(b5, 262, 105) in
  let b7 = w(b6, 263, 109) in
  let b8 = w(b7, 264, 101) in
  let b9 = w(b8, 265, 67) in
  let b10 = w(b9, 266, 111) in
  let b11 = w(b10, 267, 110) in
  let b12 = w(b11, 268, 102) in
  let b13 = w(b12, 269, 105) in
  let b14 = w(b13, 270, 103) in
  let b15 = w(b14, 271, 34) in
  let b16 = w(b15, 272, 58) in
  let b17 = w(b16, 273, 34) in
  let b18 = w(b17, 274, 120) in
  let b19 = w(b18, 275, 34) in
  let b20 = w(b19, 276, 125) in
  b20;

fn load_c42(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 104) in
  let b3 = w(b2, 259, 97) in
  let b4 = w(b3, 260, 110) in
  let b5 = w(b4, 261, 100) in
  let b6 = w(b5, 262, 108) in
  let b7 = w(b6, 263, 101) in
  let b8 = w(b7, 264, 114) in
  let b9 = w(b8, 265, 115) in
  let b10 = w(b9, 266, 34) in
  let b11 = w(b10, 267, 58) in
  let b12 = w(b11, 268, 123) in
  let b13 = w(b12, 269, 125) in
  let b14 = w(b13, 270, 125) in
  b14;

fn load_c43(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 108) in
  let b4 = w(b3, 260, 117) in
  let b5 = w(b4, 261, 103) in
  let b6 = w(b5, 262, 105) in
  let b7 = w(b6, 263, 110) in
  let b8 = w(b7, 264, 115) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 123) in
  let b12 = w(b11, 268, 125) in
  let b13 = w(b12, 269, 125) in
  b13;

fn load_c44(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 109) in
  let b3 = w(b2, 259, 111) in
  let b4 = w(b3, 260, 100) in
  let b5 = w(b4, 261, 117) in
  let b6 = w(b5, 262, 108) in
  let b7 = w(b6, 263, 101) in
  let b8 = w(b7, 264, 115) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 123) in
  let b12 = w(b11, 268, 125) in
  let b13 = w(b12, 269, 125) in
  b13;

fn load_c45(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 105) in
  let b3 = w(b2, 259, 109) in
  let b4 = w(b3, 260, 112) in
  let b5 = w(b4, 261, 111) in
  let b6 = w(b5, 262, 114) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 115) in
  let b9 = w(b8, 265, 34) in
  let b10 = w(b9, 266, 58) in
  let b11 = w(b10, 267, 91) in
  let b12 = w(b11, 268, 93) in
  let b13 = w(b12, 269, 125) in
  b13;

fn load_c46(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 101) in
  let b3 = w(b2, 259, 120) in
  let b4 = w(b3, 260, 112) in
  let b5 = w(b4, 261, 101) in
  let b6 = w(b5, 262, 114) in
  let b7 = w(b6, 263, 105) in
  let b8 = w(b7, 264, 109) in
  let b9 = w(b8, 265, 101) in
  let b10 = w(b9, 266, 110) in
  let b11 = w(b10, 267, 116) in
  let b12 = w(b11, 268, 97) in
  let b13 = w(b12, 269, 108) in
  let b14 = w(b13, 270, 34) in
  let b15 = w(b14, 271, 58) in
  let b16 = w(b15, 272, 116) in
  let b17 = w(b16, 273, 114) in
  let b18 = w(b17, 274, 117) in
  let b19 = w(b18, 275, 101) in
  let b20 = w(b19, 276, 125) in
  b20;

fn load_c47(s:ints) -> ints =
  let b0 = w(s, 256, 123) in
  let b1 = w(b0, 257, 34) in
  let b2 = w(b1, 258, 112) in
  let b3 = w(b2, 259, 114) in
  let b4 = w(b3, 260, 101) in
  let b5 = w(b4, 261, 115) in
  let b6 = w(b5, 262, 101) in
  let b7 = w(b6, 263, 116) in
  let b8 = w(b7, 264, 34) in
  let b9 = w(b8, 265, 58) in
  let b10 = w(b9, 266, 34) in
  let b11 = w(b10, 267, 98) in
  let b12 = w(b11, 268, 97) in
  let b13 = w(b12, 269, 100) in
  let b14 = w(b13, 270, 1) in
  let b15 = w(b14, 271, 115) in
  let b16 = w(b15, 272, 116) in
  let b17 = w(b16, 273, 114) in
  let b18 = w(b17, 274, 34) in
  let b19 = w(b18, 275, 125) in
  b19;

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 47, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 24, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 29, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 34, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 15, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 16, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 40, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 40, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 37, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 15, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 53, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 14, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 33, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 24, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 32, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 33, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 66, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 72, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 80, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 67, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 7, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 3, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 4, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 4, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 16, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 35, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 30, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 27, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 27, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 18, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 18, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 20, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 15, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 15, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 26, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 16, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 17, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 14, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 21, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 15, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 14, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 14, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 14, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 21, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 20, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
