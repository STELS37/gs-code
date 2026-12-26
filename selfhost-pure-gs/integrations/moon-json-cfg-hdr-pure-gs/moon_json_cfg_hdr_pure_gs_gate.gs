// Standalone pure-GS zero-libc moonrepo workspace JSON config validator
// Subsystem: selfhost-pure-gs/integrations/moon-json-cfg-hdr-pure-gs/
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
  kid == 1 ? 4 :
  kid == 2 ? 1 :
  kid == 3 ? 2 :
  kid == 4 ? 1 :
  kid == 5 ? 1 :
  kid == 6 ? 3 :
  kid == 7 ? 3 :
  kid == 8 ? 3 :
  kid == 9 ? 3 :
  kid == 10 ? 3 :
  kid == 11 ? 3 :
  0;

fn match_key(s:ints, len:int) -> int =
  (len == 7 && r(s, 128) == 36 && r(s, 129) == 115 && r(s, 130) == 99 && r(s, 131) == 104 && r(s, 132) == 101 && r(s, 133) == 109 && r(s, 134) == 97) ? 0 :
  (len == 8 && r(s, 128) == 112 && r(s, 129) == 114 && r(s, 130) == 111 && r(s, 131) == 106 && r(s, 132) == 101 && r(s, 133) == 99 && r(s, 134) == 116 && r(s, 135) == 115) ? 1 :
  (len == 14 && r(s, 128) == 100 && r(s, 129) == 101 && r(s, 130) == 102 && r(s, 131) == 97 && r(s, 132) == 117 && r(s, 133) == 108 && r(s, 134) == 116 && r(s, 135) == 80 && r(s, 136) == 114 && r(s, 137) == 111 && r(s, 138) == 106 && r(s, 139) == 101 && r(s, 140) == 99 && r(s, 141) == 116) ? 2 :
  (len == 9 && r(s, 128) == 116 && r(s, 129) == 101 && r(s, 130) == 108 && r(s, 131) == 101 && r(s, 132) == 109 && r(s, 133) == 101 && r(s, 134) == 116 && r(s, 135) == 114 && r(s, 136) == 121) ? 3 :
  (len == 17 && r(s, 128) == 118 && r(s, 129) == 101 && r(s, 130) == 114 && r(s, 131) == 115 && r(s, 132) == 105 && r(s, 133) == 111 && r(s, 134) == 110 && r(s, 135) == 67 && r(s, 136) == 111 && r(s, 137) == 110 && r(s, 138) == 115 && r(s, 139) == 116 && r(s, 140) == 114 && r(s, 141) == 97 && r(s, 142) == 105 && r(s, 143) == 110 && r(s, 144) == 116) ? 4 :
  (len == 7 && r(s, 128) == 101 && r(s, 129) == 120 && r(s, 130) == 116 && r(s, 131) == 101 && r(s, 132) == 110 && r(s, 133) == 100 && r(s, 134) == 115) ? 5 :
  (len == 3 && r(s, 128) == 118 && r(s, 129) == 99 && r(s, 130) == 115) ? 6 :
  (len == 6 && r(s, 128) == 114 && r(s, 129) == 117 && r(s, 130) == 110 && r(s, 131) == 110 && r(s, 132) == 101 && r(s, 133) == 114) ? 7 :
  (len == 8 && r(s, 128) == 110 && r(s, 129) == 111 && r(s, 130) == 116 && r(s, 131) == 105 && r(s, 132) == 102 && r(s, 133) == 105 && r(s, 134) == 101 && r(s, 135) == 114) ? 8 :
  (len == 6 && r(s, 128) == 104 && r(s, 129) == 97 && r(s, 130) == 115 && r(s, 131) == 104 && r(s, 132) == 101 && r(s, 133) == 114) ? 9 :
  (len == 10 && r(s, 128) == 99 && r(s, 129) == 111 && r(s, 130) == 100 && r(s, 131) == 101 && r(s, 132) == 111 && r(s, 133) == 119 && r(s, 134) == 110 && r(s, 135) == 101 && r(s, 136) == 114 && r(s, 137) == 115) ? 10 :
  (len == 11 && r(s, 128) == 101 && r(s, 129) == 120 && r(s, 130) == 112 && r(s, 131) == 101 && r(s, 132) == 114 && r(s, 133) == 105 && r(s, 134) == 109 && r(s, 135) == 101 && r(s, 136) == 110 && r(s, 137) == 116 && r(s, 138) == 115) ? 11 :
  -1;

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

fn step_str_char(s:ints, b:int, next_state:int, is_key:int) -> ints =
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
    is_key == 1 ? (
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
  is_key == 1 ? buf_push(s, b) : s;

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
  st == 2 ? step_str_char(s, b, 3, 1) :
  st == 7 ? step_str_char(s, b, 5, 0) :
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
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 112) in
  let s3 = w(s2, 259, 114) in
  let s4 = w(s3, 260, 111) in
  let s5 = w(s4, 261, 106) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 99) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 115) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 58) in
  let s12 = w(s11, 268, 91) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 97) in
  let s15 = w(s14, 271, 112) in
  let s16 = w(s15, 272, 112) in
  let s17 = w(s16, 273, 115) in
  let s18 = w(s17, 274, 47) in
  let s19 = w(s18, 275, 42) in
  let s20 = w(s19, 276, 34) in
  let s21 = w(s20, 277, 44) in
  let s22 = w(s21, 278, 34) in
  let s23 = w(s22, 279, 112) in
  let s24 = w(s23, 280, 97) in
  let s25 = w(s24, 281, 99) in
  let s26 = w(s25, 282, 107) in
  let s27 = w(s26, 283, 97) in
  let s28 = w(s27, 284, 103) in
  let s29 = w(s28, 285, 101) in
  let s30 = w(s29, 286, 115) in
  let s31 = w(s30, 287, 47) in
  let s32 = w(s31, 288, 42) in
  let s33 = w(s32, 289, 34) in
  let s34 = w(s33, 290, 93) in
  w(s34, 291, 125);

fn load_c1(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 36) in
  let s3 = w(s2, 259, 115) in
  let s4 = w(s3, 260, 99) in
  let s5 = w(s4, 261, 104) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 109) in
  let s8 = w(s7, 264, 97) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 104) in
  let s13 = w(s12, 269, 116) in
  let s14 = w(s13, 270, 116) in
  let s15 = w(s14, 271, 112) in
  let s16 = w(s15, 272, 115) in
  let s17 = w(s16, 273, 58) in
  let s18 = w(s17, 274, 47) in
  let s19 = w(s18, 275, 47) in
  let s20 = w(s19, 276, 109) in
  let s21 = w(s20, 277, 111) in
  let s22 = w(s21, 278, 111) in
  let s23 = w(s22, 279, 110) in
  let s24 = w(s23, 280, 114) in
  let s25 = w(s24, 281, 101) in
  let s26 = w(s25, 282, 112) in
  let s27 = w(s26, 283, 111) in
  let s28 = w(s27, 284, 46) in
  let s29 = w(s28, 285, 100) in
  let s30 = w(s29, 286, 101) in
  let s31 = w(s30, 287, 118) in
  let s32 = w(s31, 288, 47) in
  let s33 = w(s32, 289, 115) in
  let s34 = w(s33, 290, 99) in
  let s35 = w(s34, 291, 104) in
  let s36 = w(s35, 292, 101) in
  let s37 = w(s36, 293, 109) in
  let s38 = w(s37, 294, 97) in
  let s39 = w(s38, 295, 115) in
  let s40 = w(s39, 296, 47) in
  let s41 = w(s40, 297, 119) in
  let s42 = w(s41, 298, 111) in
  let s43 = w(s42, 299, 114) in
  let s44 = w(s43, 300, 107) in
  let s45 = w(s44, 301, 115) in
  let s46 = w(s45, 302, 112) in
  let s47 = w(s46, 303, 97) in
  let s48 = w(s47, 304, 99) in
  let s49 = w(s48, 305, 101) in
  let s50 = w(s49, 306, 46) in
  let s51 = w(s50, 307, 106) in
  let s52 = w(s51, 308, 115) in
  let s53 = w(s52, 309, 111) in
  let s54 = w(s53, 310, 110) in
  let s55 = w(s54, 311, 34) in
  let s56 = w(s55, 312, 44) in
  let s57 = w(s56, 313, 34) in
  let s58 = w(s57, 314, 112) in
  let s59 = w(s58, 315, 114) in
  let s60 = w(s59, 316, 111) in
  let s61 = w(s60, 317, 106) in
  let s62 = w(s61, 318, 101) in
  let s63 = w(s62, 319, 99) in
  let s64 = w(s63, 320, 116) in
  let s65 = w(s64, 321, 115) in
  let s66 = w(s65, 322, 34) in
  let s67 = w(s66, 323, 58) in
  let s68 = w(s67, 324, 91) in
  let s69 = w(s68, 325, 93) in
  w(s69, 326, 125);

fn load_c2(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 100) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 102) in
  let s5 = w(s4, 261, 97) in
  let s6 = w(s5, 262, 117) in
  let s7 = w(s6, 263, 108) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 80) in
  let s10 = w(s9, 266, 114) in
  let s11 = w(s10, 267, 111) in
  let s12 = w(s11, 268, 106) in
  let s13 = w(s12, 269, 101) in
  let s14 = w(s13, 270, 99) in
  let s15 = w(s14, 271, 116) in
  let s16 = w(s15, 272, 34) in
  let s17 = w(s16, 273, 58) in
  let s18 = w(s17, 274, 34) in
  let s19 = w(s18, 275, 119) in
  let s20 = w(s19, 276, 101) in
  let s21 = w(s20, 277, 98) in
  let s22 = w(s21, 278, 34) in
  w(s22, 279, 125);

fn load_c3(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 108) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 109) in
  let s7 = w(s6, 263, 101) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 114) in
  let s10 = w(s9, 266, 121) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 58) in
  let s13 = w(s12, 269, 116) in
  let s14 = w(s13, 270, 114) in
  let s15 = w(s14, 271, 117) in
  let s16 = w(s15, 272, 101) in
  w(s16, 273, 125);

fn load_c4(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 108) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 109) in
  let s7 = w(s6, 263, 101) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 114) in
  let s10 = w(s9, 266, 121) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 58) in
  let s13 = w(s12, 269, 102) in
  let s14 = w(s13, 270, 97) in
  let s15 = w(s14, 271, 108) in
  let s16 = w(s15, 272, 115) in
  let s17 = w(s16, 273, 101) in
  w(s17, 274, 125);

fn load_c5(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 118) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 114) in
  let s5 = w(s4, 261, 115) in
  let s6 = w(s5, 262, 105) in
  let s7 = w(s6, 263, 111) in
  let s8 = w(s7, 264, 110) in
  let s9 = w(s8, 265, 67) in
  let s10 = w(s9, 266, 111) in
  let s11 = w(s10, 267, 110) in
  let s12 = w(s11, 268, 115) in
  let s13 = w(s12, 269, 116) in
  let s14 = w(s13, 270, 114) in
  let s15 = w(s14, 271, 97) in
  let s16 = w(s15, 272, 105) in
  let s17 = w(s16, 273, 110) in
  let s18 = w(s17, 274, 116) in
  let s19 = w(s18, 275, 34) in
  let s20 = w(s19, 276, 58) in
  let s21 = w(s20, 277, 34) in
  let s22 = w(s21, 278, 62) in
  let s23 = w(s22, 279, 61) in
  let s24 = w(s23, 280, 49) in
  let s25 = w(s24, 281, 46) in
  let s26 = w(s25, 282, 50) in
  let s27 = w(s26, 283, 48) in
  let s28 = w(s27, 284, 46) in
  let s29 = w(s28, 285, 48) in
  let s30 = w(s29, 286, 34) in
  w(s30, 287, 125);

fn load_c6(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 120) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 110) in
  let s7 = w(s6, 263, 100) in
  let s8 = w(s7, 264, 115) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 104) in
  let s13 = w(s12, 269, 116) in
  let s14 = w(s13, 270, 116) in
  let s15 = w(s14, 271, 112) in
  let s16 = w(s15, 272, 115) in
  let s17 = w(s16, 273, 58) in
  let s18 = w(s17, 274, 47) in
  let s19 = w(s18, 275, 47) in
  let s20 = w(s19, 276, 101) in
  let s21 = w(s20, 277, 120) in
  let s22 = w(s21, 278, 97) in
  let s23 = w(s22, 279, 109) in
  let s24 = w(s23, 280, 112) in
  let s25 = w(s24, 281, 108) in
  let s26 = w(s25, 282, 101) in
  let s27 = w(s26, 283, 46) in
  let s28 = w(s27, 284, 99) in
  let s29 = w(s28, 285, 111) in
  let s30 = w(s29, 286, 109) in
  let s31 = w(s30, 287, 47) in
  let s32 = w(s31, 288, 109) in
  let s33 = w(s32, 289, 111) in
  let s34 = w(s33, 290, 111) in
  let s35 = w(s34, 291, 110) in
  let s36 = w(s35, 292, 46) in
  let s37 = w(s36, 293, 106) in
  let s38 = w(s37, 294, 115) in
  let s39 = w(s38, 295, 111) in
  let s40 = w(s39, 296, 110) in
  let s41 = w(s40, 297, 34) in
  w(s41, 298, 125);

fn load_c7(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 118) in
  let s3 = w(s2, 259, 99) in
  let s4 = w(s3, 260, 115) in
  let s5 = w(s4, 261, 34) in
  let s6 = w(s5, 262, 58) in
  let s7 = w(s6, 263, 123) in
  let s8 = w(s7, 264, 125) in
  w(s8, 265, 125);

fn load_c8(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 118) in
  let s3 = w(s2, 259, 99) in
  let s4 = w(s3, 260, 115) in
  let s5 = w(s4, 261, 34) in
  let s6 = w(s5, 262, 58) in
  let s7 = w(s6, 263, 123) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 109) in
  let s10 = w(s9, 266, 97) in
  let s11 = w(s10, 267, 110) in
  let s12 = w(s11, 268, 97) in
  let s13 = w(s12, 269, 103) in
  let s14 = w(s13, 270, 101) in
  let s15 = w(s14, 271, 114) in
  let s16 = w(s15, 272, 34) in
  let s17 = w(s16, 273, 58) in
  let s18 = w(s17, 274, 34) in
  let s19 = w(s18, 275, 103) in
  let s20 = w(s19, 276, 105) in
  let s21 = w(s20, 277, 116) in
  let s22 = w(s21, 278, 34) in
  let s23 = w(s22, 279, 44) in
  let s24 = w(s23, 280, 34) in
  let s25 = w(s24, 281, 100) in
  let s26 = w(s25, 282, 101) in
  let s27 = w(s26, 283, 102) in
  let s28 = w(s27, 284, 97) in
  let s29 = w(s28, 285, 117) in
  let s30 = w(s29, 286, 108) in
  let s31 = w(s30, 287, 116) in
  let s32 = w(s31, 288, 66) in
  let s33 = w(s32, 289, 114) in
  let s34 = w(s33, 290, 97) in
  let s35 = w(s34, 291, 110) in
  let s36 = w(s35, 292, 99) in
  let s37 = w(s36, 293, 104) in
  let s38 = w(s37, 294, 34) in
  let s39 = w(s38, 295, 58) in
  let s40 = w(s39, 296, 34) in
  let s41 = w(s40, 297, 109) in
  let s42 = w(s41, 298, 97) in
  let s43 = w(s42, 299, 105) in
  let s44 = w(s43, 300, 110) in
  let s45 = w(s44, 301, 34) in
  let s46 = w(s45, 302, 125) in
  w(s46, 303, 125);

fn load_c9(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 114) in
  let s3 = w(s2, 259, 117) in
  let s4 = w(s3, 260, 110) in
  let s5 = w(s4, 261, 110) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 114) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 123) in
  let s11 = w(s10, 267, 125) in
  w(s11, 268, 125);

fn load_c10(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 114) in
  let s3 = w(s2, 259, 117) in
  let s4 = w(s3, 260, 110) in
  let s5 = w(s4, 261, 110) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 114) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 123) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 97) in
  let s13 = w(s12, 269, 114) in
  let s14 = w(s13, 270, 99) in
  let s15 = w(s14, 271, 104) in
  let s16 = w(s15, 272, 105) in
  let s17 = w(s16, 273, 118) in
  let s18 = w(s17, 274, 97) in
  let s19 = w(s18, 275, 98) in
  let s20 = w(s19, 276, 108) in
  let s21 = w(s20, 277, 101) in
  let s22 = w(s21, 278, 84) in
  let s23 = w(s22, 279, 97) in
  let s24 = w(s23, 280, 114) in
  let s25 = w(s24, 281, 103) in
  let s26 = w(s25, 282, 101) in
  let s27 = w(s26, 283, 116) in
  let s28 = w(s27, 284, 115) in
  let s29 = w(s28, 285, 34) in
  let s30 = w(s29, 286, 58) in
  let s31 = w(s30, 287, 91) in
  let s32 = w(s31, 288, 34) in
  let s33 = w(s32, 289, 98) in
  let s34 = w(s33, 290, 117) in
  let s35 = w(s34, 291, 105) in
  let s36 = w(s35, 292, 108) in
  let s37 = w(s36, 293, 100) in
  let s38 = w(s37, 294, 34) in
  let s39 = w(s38, 295, 93) in
  let s40 = w(s39, 296, 44) in
  let s41 = w(s40, 297, 34) in
  let s42 = w(s41, 298, 99) in
  let s43 = w(s42, 299, 97) in
  let s44 = w(s43, 300, 99) in
  let s45 = w(s44, 301, 104) in
  let s46 = w(s45, 302, 101) in
  let s47 = w(s46, 303, 76) in
  let s48 = w(s47, 304, 105) in
  let s49 = w(s48, 305, 102) in
  let s50 = w(s49, 306, 101) in
  let s51 = w(s50, 307, 116) in
  let s52 = w(s51, 308, 105) in
  let s53 = w(s52, 309, 109) in
  let s54 = w(s53, 310, 101) in
  let s55 = w(s54, 311, 34) in
  let s56 = w(s55, 312, 58) in
  let s57 = w(s56, 313, 34) in
  let s58 = w(s57, 314, 55) in
  let s59 = w(s58, 315, 32) in
  let s60 = w(s59, 316, 100) in
  let s61 = w(s60, 317, 97) in
  let s62 = w(s61, 318, 121) in
  let s63 = w(s62, 319, 115) in
  let s64 = w(s63, 320, 34) in
  let s65 = w(s64, 321, 125) in
  w(s65, 322, 125);

fn load_c11(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 110) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 105) in
  let s6 = w(s5, 262, 102) in
  let s7 = w(s6, 263, 105) in
  let s8 = w(s7, 264, 101) in
  let s9 = w(s8, 265, 114) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 58) in
  let s12 = w(s11, 268, 123) in
  let s13 = w(s12, 269, 125) in
  w(s13, 270, 125);

fn load_c12(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 104) in
  let s3 = w(s2, 259, 97) in
  let s4 = w(s3, 260, 115) in
  let s5 = w(s4, 261, 104) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 114) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 123) in
  let s11 = w(s10, 267, 125) in
  w(s11, 268, 125);

fn load_c13(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 104) in
  let s3 = w(s2, 259, 97) in
  let s4 = w(s3, 260, 115) in
  let s5 = w(s4, 261, 104) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 114) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 123) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 111) in
  let s13 = w(s12, 269, 112) in
  let s14 = w(s13, 270, 116) in
  let s15 = w(s14, 271, 105) in
  let s16 = w(s15, 272, 109) in
  let s17 = w(s16, 273, 105) in
  let s18 = w(s17, 274, 122) in
  let s19 = w(s18, 275, 97) in
  let s20 = w(s19, 276, 116) in
  let s21 = w(s20, 277, 105) in
  let s22 = w(s21, 278, 111) in
  let s23 = w(s22, 279, 110) in
  let s24 = w(s23, 280, 34) in
  let s25 = w(s24, 281, 58) in
  let s26 = w(s25, 282, 34) in
  let s27 = w(s26, 283, 97) in
  let s28 = w(s27, 284, 99) in
  let s29 = w(s28, 285, 99) in
  let s30 = w(s29, 286, 117) in
  let s31 = w(s30, 287, 114) in
  let s32 = w(s31, 288, 97) in
  let s33 = w(s32, 289, 99) in
  let s34 = w(s33, 290, 121) in
  let s35 = w(s34, 291, 34) in
  let s36 = w(s35, 292, 44) in
  let s37 = w(s36, 293, 34) in
  let s38 = w(s37, 294, 119) in
  let s39 = w(s38, 295, 97) in
  let s40 = w(s39, 296, 108) in
  let s41 = w(s40, 297, 107) in
  let s42 = w(s41, 298, 83) in
  let s43 = w(s42, 299, 116) in
  let s44 = w(s43, 300, 114) in
  let s45 = w(s44, 301, 97) in
  let s46 = w(s45, 302, 116) in
  let s47 = w(s46, 303, 101) in
  let s48 = w(s47, 304, 103) in
  let s49 = w(s48, 305, 121) in
  let s50 = w(s49, 306, 34) in
  let s51 = w(s50, 307, 58) in
  let s52 = w(s51, 308, 34) in
  let s53 = w(s52, 309, 118) in
  let s54 = w(s53, 310, 99) in
  let s55 = w(s54, 311, 115) in
  let s56 = w(s55, 312, 34) in
  let s57 = w(s56, 313, 125) in
  w(s57, 314, 125);

fn load_c14(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 99) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 111) in
  let s7 = w(s6, 263, 119) in
  let s8 = w(s7, 264, 110) in
  let s9 = w(s8, 265, 101) in
  let s10 = w(s9, 266, 114) in
  let s11 = w(s10, 267, 115) in
  let s12 = w(s11, 268, 34) in
  let s13 = w(s12, 269, 58) in
  let s14 = w(s13, 270, 123) in
  let s15 = w(s14, 271, 125) in
  w(s15, 272, 125);

fn load_c15(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 120) in
  let s4 = w(s3, 260, 112) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 114) in
  let s7 = w(s6, 263, 105) in
  let s8 = w(s7, 264, 109) in
  let s9 = w(s8, 265, 101) in
  let s10 = w(s9, 266, 110) in
  let s11 = w(s10, 267, 116) in
  let s12 = w(s11, 268, 115) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 58) in
  let s15 = w(s14, 271, 123) in
  let s16 = w(s15, 272, 125) in
  w(s16, 273, 125);

fn load_c16(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 112) in
  let s3 = w(s2, 259, 114) in
  let s4 = w(s3, 260, 111) in
  let s5 = w(s4, 261, 106) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 99) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 115) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 58) in
  let s12 = w(s11, 268, 91) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 97) in
  let s15 = w(s14, 271, 112) in
  let s16 = w(s15, 272, 112) in
  let s17 = w(s16, 273, 115) in
  let s18 = w(s17, 274, 47) in
  let s19 = w(s18, 275, 119) in
  let s20 = w(s19, 276, 101) in
  let s21 = w(s20, 277, 98) in
  let s22 = w(s21, 278, 34) in
  let s23 = w(s22, 279, 93) in
  let s24 = w(s23, 280, 44) in
  let s25 = w(s24, 281, 34) in
  let s26 = w(s25, 282, 116) in
  let s27 = w(s26, 283, 101) in
  let s28 = w(s27, 284, 108) in
  let s29 = w(s28, 285, 101) in
  let s30 = w(s29, 286, 109) in
  let s31 = w(s30, 287, 101) in
  let s32 = w(s31, 288, 116) in
  let s33 = w(s32, 289, 114) in
  let s34 = w(s33, 290, 121) in
  let s35 = w(s34, 291, 34) in
  let s36 = w(s35, 292, 58) in
  let s37 = w(s36, 293, 102) in
  let s38 = w(s37, 294, 97) in
  let s39 = w(s38, 295, 108) in
  let s40 = w(s39, 296, 115) in
  let s41 = w(s40, 297, 101) in
  let s42 = w(s41, 298, 44) in
  let s43 = w(s42, 299, 34) in
  let s44 = w(s43, 300, 100) in
  let s45 = w(s44, 301, 101) in
  let s46 = w(s45, 302, 102) in
  let s47 = w(s46, 303, 97) in
  let s48 = w(s47, 304, 117) in
  let s49 = w(s48, 305, 108) in
  let s50 = w(s49, 306, 116) in
  let s51 = w(s50, 307, 80) in
  let s52 = w(s51, 308, 114) in
  let s53 = w(s52, 309, 111) in
  let s54 = w(s53, 310, 106) in
  let s55 = w(s54, 311, 101) in
  let s56 = w(s55, 312, 99) in
  let s57 = w(s56, 313, 116) in
  let s58 = w(s57, 314, 34) in
  let s59 = w(s58, 315, 58) in
  let s60 = w(s59, 316, 34) in
  let s61 = w(s60, 317, 119) in
  let s62 = w(s61, 318, 101) in
  let s63 = w(s62, 319, 98) in
  let s64 = w(s63, 320, 34) in
  w(s64, 321, 125);

fn load_c17(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 112) in
  let s3 = w(s2, 259, 114) in
  let s4 = w(s3, 260, 111) in
  let s5 = w(s4, 261, 106) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 99) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 115) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 58) in
  let s12 = w(s11, 268, 91) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 97) in
  let s15 = w(s14, 271, 34) in
  let s16 = w(s15, 272, 44) in
  let s17 = w(s16, 273, 34) in
  let s18 = w(s17, 274, 98) in
  let s19 = w(s18, 275, 34) in
  let s20 = w(s19, 276, 93) in
  let s21 = w(s20, 277, 44) in
  let s22 = w(s21, 278, 34) in
  let s23 = w(s22, 279, 118) in
  let s24 = w(s23, 280, 99) in
  let s25 = w(s24, 281, 115) in
  let s26 = w(s25, 282, 34) in
  let s27 = w(s26, 283, 58) in
  let s28 = w(s27, 284, 123) in
  let s29 = w(s28, 285, 34) in
  let s30 = w(s29, 286, 109) in
  let s31 = w(s30, 287, 97) in
  let s32 = w(s31, 288, 110) in
  let s33 = w(s32, 289, 97) in
  let s34 = w(s33, 290, 103) in
  let s35 = w(s34, 291, 101) in
  let s36 = w(s35, 292, 114) in
  let s37 = w(s36, 293, 34) in
  let s38 = w(s37, 294, 58) in
  let s39 = w(s38, 295, 34) in
  let s40 = w(s39, 296, 103) in
  let s41 = w(s40, 297, 105) in
  let s42 = w(s41, 298, 116) in
  let s43 = w(s42, 299, 34) in
  let s44 = w(s43, 300, 125) in
  let s45 = w(s44, 301, 44) in
  let s46 = w(s45, 302, 34) in
  let s47 = w(s46, 303, 114) in
  let s48 = w(s47, 304, 117) in
  let s49 = w(s48, 305, 110) in
  let s50 = w(s49, 306, 110) in
  let s51 = w(s50, 307, 101) in
  let s52 = w(s51, 308, 114) in
  let s53 = w(s52, 309, 34) in
  let s54 = w(s53, 310, 58) in
  let s55 = w(s54, 311, 123) in
  let s56 = w(s55, 312, 34) in
  let s57 = w(s56, 313, 105) in
  let s58 = w(s57, 314, 110) in
  let s59 = w(s58, 315, 104) in
  let s60 = w(s59, 316, 101) in
  let s61 = w(s60, 317, 114) in
  let s62 = w(s61, 318, 105) in
  let s63 = w(s62, 319, 116) in
  let s64 = w(s63, 320, 67) in
  let s65 = w(s64, 321, 111) in
  let s66 = w(s65, 322, 108) in
  let s67 = w(s66, 323, 111) in
  let s68 = w(s67, 324, 114) in
  let s69 = w(s68, 325, 115) in
  let s70 = w(s69, 326, 70) in
  let s71 = w(s70, 327, 111) in
  let s72 = w(s71, 328, 114) in
  let s73 = w(s72, 329, 80) in
  let s74 = w(s73, 330, 105) in
  let s75 = w(s74, 331, 112) in
  let s76 = w(s75, 332, 101) in
  let s77 = w(s76, 333, 100) in
  let s78 = w(s77, 334, 84) in
  let s79 = w(s78, 335, 97) in
  let s80 = w(s79, 336, 115) in
  let s81 = w(s80, 337, 107) in
  let s82 = w(s81, 338, 115) in
  let s83 = w(s82, 339, 34) in
  let s84 = w(s83, 340, 58) in
  let s85 = w(s84, 341, 116) in
  let s86 = w(s85, 342, 114) in
  let s87 = w(s86, 343, 117) in
  let s88 = w(s87, 344, 101) in
  let s89 = w(s88, 345, 125) in
  w(s89, 346, 125);

fn load_c18(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 104) in
  let s3 = w(s2, 259, 97) in
  let s4 = w(s3, 260, 115) in
  let s5 = w(s4, 261, 104) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 114) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 123) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 98) in
  let s13 = w(s12, 269, 97) in
  let s14 = w(s13, 270, 116) in
  let s15 = w(s14, 271, 99) in
  let s16 = w(s15, 272, 104) in
  let s17 = w(s16, 273, 83) in
  let s18 = w(s17, 274, 105) in
  let s19 = w(s18, 275, 122) in
  let s20 = w(s19, 276, 101) in
  let s21 = w(s20, 277, 34) in
  let s22 = w(s21, 278, 58) in
  let s23 = w(s22, 279, 50) in
  let s24 = w(s23, 280, 53) in
  let s25 = w(s24, 281, 48) in
  let s26 = w(s25, 282, 48) in
  let s27 = w(s26, 283, 125) in
  let s28 = w(s27, 284, 44) in
  let s29 = w(s28, 285, 34) in
  let s30 = w(s29, 286, 101) in
  let s31 = w(s30, 287, 120) in
  let s32 = w(s31, 288, 112) in
  let s33 = w(s32, 289, 101) in
  let s34 = w(s33, 290, 114) in
  let s35 = w(s34, 291, 105) in
  let s36 = w(s35, 292, 109) in
  let s37 = w(s36, 293, 101) in
  let s38 = w(s37, 294, 110) in
  let s39 = w(s38, 295, 116) in
  let s40 = w(s39, 296, 115) in
  let s41 = w(s40, 297, 34) in
  let s42 = w(s41, 298, 58) in
  let s43 = w(s42, 299, 123) in
  let s44 = w(s43, 300, 34) in
  let s45 = w(s44, 301, 105) in
  let s46 = w(s45, 302, 110) in
  let s47 = w(s46, 303, 116) in
  let s48 = w(s47, 304, 101) in
  let s49 = w(s48, 305, 114) in
  let s50 = w(s49, 306, 119) in
  let s51 = w(s50, 307, 101) in
  let s52 = w(s51, 308, 97) in
  let s53 = w(s52, 309, 118) in
  let s54 = w(s53, 310, 101) in
  let s55 = w(s54, 311, 100) in
  let s56 = w(s55, 312, 84) in
  let s57 = w(s56, 313, 97) in
  let s58 = w(s57, 314, 115) in
  let s59 = w(s58, 315, 107) in
  let s60 = w(s59, 316, 73) in
  let s61 = w(s60, 317, 110) in
  let s62 = w(s61, 318, 104) in
  let s63 = w(s62, 319, 101) in
  let s64 = w(s63, 320, 114) in
  let s65 = w(s64, 321, 105) in
  let s66 = w(s65, 322, 116) in
  let s67 = w(s66, 323, 97) in
  let s68 = w(s67, 324, 110) in
  let s69 = w(s68, 325, 99) in
  let s70 = w(s69, 326, 101) in
  let s71 = w(s70, 327, 34) in
  let s72 = w(s71, 328, 58) in
  let s73 = w(s72, 329, 116) in
  let s74 = w(s73, 330, 114) in
  let s75 = w(s74, 331, 117) in
  let s76 = w(s75, 332, 101) in
  let s77 = w(s76, 333, 125) in
  w(s77, 334, 125);

fn load_c19(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 10) in
  let s2 = w(s1, 258, 32) in
  let s3 = w(s2, 259, 32) in
  let s4 = w(s3, 260, 34) in
  let s5 = w(s4, 261, 112) in
  let s6 = w(s5, 262, 114) in
  let s7 = w(s6, 263, 111) in
  let s8 = w(s7, 264, 106) in
  let s9 = w(s8, 265, 101) in
  let s10 = w(s9, 266, 99) in
  let s11 = w(s10, 267, 116) in
  let s12 = w(s11, 268, 115) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 58) in
  let s15 = w(s14, 271, 32) in
  let s16 = w(s15, 272, 91) in
  let s17 = w(s16, 273, 34) in
  let s18 = w(s17, 274, 97) in
  let s19 = w(s18, 275, 112) in
  let s20 = w(s19, 276, 112) in
  let s21 = w(s20, 277, 115) in
  let s22 = w(s21, 278, 47) in
  let s23 = w(s22, 279, 42) in
  let s24 = w(s23, 280, 34) in
  let s25 = w(s24, 281, 93) in
  let s26 = w(s25, 282, 44) in
  let s27 = w(s26, 283, 10) in
  let s28 = w(s27, 284, 32) in
  let s29 = w(s28, 285, 32) in
  let s30 = w(s29, 286, 34) in
  let s31 = w(s30, 287, 116) in
  let s32 = w(s31, 288, 101) in
  let s33 = w(s32, 289, 108) in
  let s34 = w(s33, 290, 101) in
  let s35 = w(s34, 291, 109) in
  let s36 = w(s35, 292, 101) in
  let s37 = w(s36, 293, 116) in
  let s38 = w(s37, 294, 114) in
  let s39 = w(s38, 295, 121) in
  let s40 = w(s39, 296, 34) in
  let s41 = w(s40, 297, 58) in
  let s42 = w(s41, 298, 32) in
  let s43 = w(s42, 299, 116) in
  let s44 = w(s43, 300, 114) in
  let s45 = w(s44, 301, 117) in
  let s46 = w(s45, 302, 101) in
  let s47 = w(s46, 303, 44) in
  let s48 = w(s47, 304, 10) in
  let s49 = w(s48, 305, 32) in
  let s50 = w(s49, 306, 32) in
  let s51 = w(s50, 307, 34) in
  let s52 = w(s51, 308, 100) in
  let s53 = w(s52, 309, 101) in
  let s54 = w(s53, 310, 102) in
  let s55 = w(s54, 311, 97) in
  let s56 = w(s55, 312, 117) in
  let s57 = w(s56, 313, 108) in
  let s58 = w(s57, 314, 116) in
  let s59 = w(s58, 315, 80) in
  let s60 = w(s59, 316, 114) in
  let s61 = w(s60, 317, 111) in
  let s62 = w(s61, 318, 106) in
  let s63 = w(s62, 319, 101) in
  let s64 = w(s63, 320, 99) in
  let s65 = w(s64, 321, 116) in
  let s66 = w(s65, 322, 34) in
  let s67 = w(s66, 323, 58) in
  let s68 = w(s67, 324, 32) in
  let s69 = w(s68, 325, 34) in
  let s70 = w(s69, 326, 97) in
  let s71 = w(s70, 327, 112) in
  let s72 = w(s71, 328, 105) in
  let s73 = w(s72, 329, 34) in
  let s74 = w(s73, 330, 10) in
  w(s74, 331, 125);

fn load_c20(s:ints) -> ints = s;

fn load_c21(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  w(s0, 257, 125);

fn load_c22(s:ints) -> ints =
  let s0 = w(s, 256, 91) in
  w(s0, 257, 93);

fn load_c23(s:ints) -> ints =
  let s0 = w(s, 256, 34) in
  let s1 = w(s0, 257, 104) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 108) in
  let s4 = w(s3, 260, 108) in
  let s5 = w(s4, 261, 111) in
  w(s5, 262, 34);

fn load_c24(s:ints) -> ints =
  let s0 = w(s, 256, 49) in
  let s1 = w(s0, 257, 50) in
  w(s1, 258, 51);

fn load_c25(s:ints) -> ints =
  let s0 = w(s, 256, 116) in
  let s1 = w(s0, 257, 114) in
  let s2 = w(s1, 258, 117) in
  w(s2, 259, 101);

fn load_c26(s:ints) -> ints =
  let s0 = w(s, 256, 110) in
  let s1 = w(s0, 257, 117) in
  let s2 = w(s1, 258, 108) in
  w(s2, 259, 108);

fn load_c27(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 117) in
  let s3 = w(s2, 259, 110) in
  let s4 = w(s3, 260, 107) in
  let s5 = w(s4, 261, 110) in
  let s6 = w(s5, 262, 111) in
  let s7 = w(s6, 263, 119) in
  let s8 = w(s7, 264, 110) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 116) in
  let s12 = w(s11, 268, 114) in
  let s13 = w(s12, 269, 117) in
  let s14 = w(s13, 270, 101) in
  w(s14, 271, 125);

fn load_c28(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 112) in
  let s3 = w(s2, 259, 114) in
  let s4 = w(s3, 260, 111) in
  let s5 = w(s4, 261, 106) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 99) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 115) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 58) in
  let s12 = w(s11, 268, 34) in
  let s13 = w(s12, 269, 97) in
  let s14 = w(s13, 270, 112) in
  let s15 = w(s14, 271, 112) in
  let s16 = w(s15, 272, 115) in
  let s17 = w(s16, 273, 47) in
  let s18 = w(s17, 274, 42) in
  let s19 = w(s18, 275, 34) in
  w(s19, 276, 125);

fn load_c29(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 112) in
  let s3 = w(s2, 259, 114) in
  let s4 = w(s3, 260, 111) in
  let s5 = w(s4, 261, 106) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 99) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 115) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 58) in
  let s12 = w(s11, 268, 123) in
  let s13 = w(s12, 269, 125) in
  w(s13, 270, 125);

fn load_c30(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 100) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 102) in
  let s5 = w(s4, 261, 97) in
  let s6 = w(s5, 262, 117) in
  let s7 = w(s6, 263, 108) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 80) in
  let s10 = w(s9, 266, 114) in
  let s11 = w(s10, 267, 111) in
  let s12 = w(s11, 268, 106) in
  let s13 = w(s12, 269, 101) in
  let s14 = w(s13, 270, 99) in
  let s15 = w(s14, 271, 116) in
  let s16 = w(s15, 272, 34) in
  let s17 = w(s16, 273, 58) in
  let s18 = w(s17, 274, 49) in
  let s19 = w(s18, 275, 50) in
  let s20 = w(s19, 276, 51) in
  w(s20, 277, 125);

fn load_c31(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 108) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 109) in
  let s7 = w(s6, 263, 101) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 114) in
  let s10 = w(s9, 266, 121) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 58) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 116) in
  let s15 = w(s14, 271, 114) in
  let s16 = w(s15, 272, 117) in
  let s17 = w(s16, 273, 101) in
  let s18 = w(s17, 274, 34) in
  w(s18, 275, 125);

fn load_c32(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 108) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 109) in
  let s7 = w(s6, 263, 101) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 114) in
  let s10 = w(s9, 266, 121) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 58) in
  let s13 = w(s12, 269, 49) in
  w(s13, 270, 125);

fn load_c33(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 118) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 114) in
  let s5 = w(s4, 261, 115) in
  let s6 = w(s5, 262, 105) in
  let s7 = w(s6, 263, 111) in
  let s8 = w(s7, 264, 110) in
  let s9 = w(s8, 265, 67) in
  let s10 = w(s9, 266, 111) in
  let s11 = w(s10, 267, 110) in
  let s12 = w(s11, 268, 115) in
  let s13 = w(s12, 269, 116) in
  let s14 = w(s13, 270, 114) in
  let s15 = w(s14, 271, 97) in
  let s16 = w(s15, 272, 105) in
  let s17 = w(s16, 273, 110) in
  let s18 = w(s17, 274, 116) in
  let s19 = w(s18, 275, 34) in
  let s20 = w(s19, 276, 58) in
  let s21 = w(s20, 277, 102) in
  let s22 = w(s21, 278, 97) in
  let s23 = w(s22, 279, 108) in
  let s24 = w(s23, 280, 115) in
  let s25 = w(s24, 281, 101) in
  w(s25, 282, 125);

fn load_c34(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 120) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 110) in
  let s7 = w(s6, 263, 100) in
  let s8 = w(s7, 264, 115) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 91) in
  let s12 = w(s11, 268, 93) in
  w(s12, 269, 125);

fn load_c35(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 36) in
  let s3 = w(s2, 259, 115) in
  let s4 = w(s3, 260, 99) in
  let s5 = w(s4, 261, 104) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 109) in
  let s8 = w(s7, 264, 97) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 52) in
  let s12 = w(s11, 268, 50) in
  w(s12, 269, 125);

fn load_c36(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 118) in
  let s3 = w(s2, 259, 99) in
  let s4 = w(s3, 260, 115) in
  let s5 = w(s4, 261, 34) in
  let s6 = w(s5, 262, 58) in
  let s7 = w(s6, 263, 91) in
  let s8 = w(s7, 264, 93) in
  w(s8, 265, 125);

fn load_c37(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 114) in
  let s3 = w(s2, 259, 117) in
  let s4 = w(s3, 260, 110) in
  let s5 = w(s4, 261, 110) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 114) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 102) in
  let s12 = w(s11, 268, 97) in
  let s13 = w(s12, 269, 115) in
  let s14 = w(s13, 270, 116) in
  let s15 = w(s14, 271, 34) in
  w(s15, 272, 125);

fn load_c38(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 110) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 105) in
  let s6 = w(s5, 262, 102) in
  let s7 = w(s6, 263, 105) in
  let s8 = w(s7, 264, 101) in
  let s9 = w(s8, 265, 114) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 58) in
  let s12 = w(s11, 268, 49) in
  let s13 = w(s12, 269, 50) in
  let s14 = w(s13, 270, 51) in
  w(s14, 271, 125);

fn load_c39(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 104) in
  let s3 = w(s2, 259, 97) in
  let s4 = w(s3, 260, 115) in
  let s5 = w(s4, 261, 104) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 114) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 116) in
  let s11 = w(s10, 267, 114) in
  let s12 = w(s11, 268, 117) in
  let s13 = w(s12, 269, 101) in
  w(s13, 270, 125);

fn load_c40(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 99) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 111) in
  let s7 = w(s6, 263, 119) in
  let s8 = w(s7, 264, 110) in
  let s9 = w(s8, 265, 101) in
  let s10 = w(s9, 266, 114) in
  let s11 = w(s10, 267, 115) in
  let s12 = w(s11, 268, 34) in
  let s13 = w(s12, 269, 58) in
  let s14 = w(s13, 270, 91) in
  let s15 = w(s14, 271, 93) in
  w(s15, 272, 125);

fn load_c41(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 120) in
  let s4 = w(s3, 260, 112) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 114) in
  let s7 = w(s6, 263, 105) in
  let s8 = w(s7, 264, 109) in
  let s9 = w(s8, 265, 101) in
  let s10 = w(s9, 266, 110) in
  let s11 = w(s10, 267, 116) in
  let s12 = w(s11, 268, 115) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 58) in
  let s15 = w(s14, 271, 34) in
  let s16 = w(s15, 272, 111) in
  let s17 = w(s16, 273, 110) in
  let s18 = w(s17, 274, 34) in
  w(s18, 275, 125);

fn load_c42(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 108) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 109) in
  let s7 = w(s6, 263, 101) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 114) in
  let s10 = w(s9, 266, 121) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 58) in
  let s13 = w(s12, 269, 116) in
  let s14 = w(s13, 270, 114) in
  let s15 = w(s14, 271, 117) in
  let s16 = w(s15, 272, 101) in
  let s17 = w(s16, 273, 44) in
  let s18 = w(s17, 274, 34) in
  let s19 = w(s18, 275, 116) in
  let s20 = w(s19, 276, 101) in
  let s21 = w(s20, 277, 108) in
  let s22 = w(s21, 278, 101) in
  let s23 = w(s22, 279, 109) in
  let s24 = w(s23, 280, 101) in
  let s25 = w(s24, 281, 116) in
  let s26 = w(s25, 282, 114) in
  let s27 = w(s26, 283, 121) in
  let s28 = w(s27, 284, 34) in
  let s29 = w(s28, 285, 58) in
  let s30 = w(s29, 286, 102) in
  let s31 = w(s30, 287, 97) in
  let s32 = w(s31, 288, 108) in
  let s33 = w(s32, 289, 115) in
  let s34 = w(s33, 290, 101) in
  w(s34, 291, 125);

fn load_c43(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 100) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 102) in
  let s5 = w(s4, 261, 97) in
  let s6 = w(s5, 262, 117) in
  let s7 = w(s6, 263, 108) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 80) in
  let s10 = w(s9, 266, 114) in
  let s11 = w(s10, 267, 111) in
  let s12 = w(s11, 268, 106) in
  let s13 = w(s12, 269, 101) in
  let s14 = w(s13, 270, 99) in
  let s15 = w(s14, 271, 116) in
  let s16 = w(s15, 272, 34) in
  let s17 = w(s16, 273, 58) in
  let s18 = w(s17, 274, 34) in
  let s19 = w(s18, 275, 97) in
  let s20 = w(s19, 276, 34) in
  let s21 = w(s20, 277, 44) in
  let s22 = w(s21, 278, 34) in
  let s23 = w(s22, 279, 100) in
  let s24 = w(s23, 280, 101) in
  let s25 = w(s24, 281, 102) in
  let s26 = w(s25, 282, 97) in
  let s27 = w(s26, 283, 117) in
  let s28 = w(s27, 284, 108) in
  let s29 = w(s28, 285, 116) in
  let s30 = w(s29, 286, 80) in
  let s31 = w(s30, 287, 114) in
  let s32 = w(s31, 288, 111) in
  let s33 = w(s32, 289, 106) in
  let s34 = w(s33, 290, 101) in
  let s35 = w(s34, 291, 99) in
  let s36 = w(s35, 292, 116) in
  let s37 = w(s36, 293, 34) in
  let s38 = w(s37, 294, 58) in
  let s39 = w(s38, 295, 34) in
  let s40 = w(s39, 296, 98) in
  let s41 = w(s40, 297, 34) in
  w(s41, 298, 125);

fn load_c44(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 108) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 109) in
  let s7 = w(s6, 263, 101) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 114) in
  let s10 = w(s9, 266, 121) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 58) in
  let s13 = w(s12, 269, 116) in
  let s14 = w(s13, 270, 114) in
  let s15 = w(s14, 271, 117) in
  let s16 = w(s15, 272, 101) in
  let s17 = w(s16, 273, 44) in
  w(s17, 274, 125);

fn load_c45(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 112) in
  let s3 = w(s2, 259, 114) in
  let s4 = w(s3, 260, 111) in
  let s5 = w(s4, 261, 106) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 99) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 115) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 58) in
  let s12 = w(s11, 268, 91) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 97) in
  let s15 = w(s14, 271, 34) in
  let s16 = w(s15, 272, 44) in
  let s17 = w(s16, 273, 93) in
  w(s17, 274, 125);

fn load_c46(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 100) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 102) in
  let s5 = w(s4, 261, 97) in
  let s6 = w(s5, 262, 117) in
  let s7 = w(s6, 263, 108) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 80) in
  let s10 = w(s9, 266, 114) in
  let s11 = w(s10, 267, 111) in
  let s12 = w(s11, 268, 106) in
  let s13 = w(s12, 269, 101) in
  let s14 = w(s13, 270, 99) in
  let s15 = w(s14, 271, 116) in
  let s16 = w(s15, 272, 34) in
  let s17 = w(s16, 273, 58) in
  let s18 = w(s17, 274, 34) in
  let s19 = w(s18, 275, 98) in
  let s20 = w(s19, 276, 97) in
  let s21 = w(s20, 277, 100) in
  let s22 = w(s21, 278, 1) in
  let s23 = w(s22, 279, 99) in
  let s24 = w(s23, 280, 116) in
  let s25 = w(s24, 281, 114) in
  let s26 = w(s25, 282, 108) in
  let s27 = w(s26, 283, 34) in
  w(s27, 284, 125);

fn load_c47(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 112) in
  let s3 = w(s2, 259, 114) in
  let s4 = w(s3, 260, 111) in
  let s5 = w(s4, 261, 106) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 99) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 115) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 58) in
  let s12 = w(s11, 268, 91) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 97) in
  let s15 = w(s14, 271, 112) in
  let s16 = w(s15, 272, 112) in
  let s17 = w(s16, 273, 115) in
  let s18 = w(s17, 274, 47) in
  let s19 = w(s18, 275, 42) in
  let s20 = w(s19, 276, 34) in
  w(s20, 277, 93);

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 36, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 71, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 24, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 18, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 19, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 32, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 43, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 10, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 48, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 13, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 67, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 15, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 13, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 59, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 17, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 18, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 66, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 91, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 79, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 76, 1) in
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
  let r28 = run_case(l28, 28, 21, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 15, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 22, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 20, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 15, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 27, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 14, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 14, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 10, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 17, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 16, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 15, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 17, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 20, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 36, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 43, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 19, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 19, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 29, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 22, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
