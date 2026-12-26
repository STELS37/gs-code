// Standalone pure-GS zero-libc Rspack JSON bundler config validator
// Subsystem: selfhost-pure-gs/integrations/rspack-json-cfg-hdr-pure-gs/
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
  kid == 12 ? 4096 :
  0;

fn key_type(kid:int) -> int =
  kid == 0 ? 1 :
  kid == 1 ? 4 :
  kid == 2 ? 3 :
  kid == 3 ? 5 :
  kid == 4 ? 1 :
  kid == 5 ? 3 :
  kid == 6 ? 3 :
  kid == 7 ? 4 :
  kid == 8 ? 3 :
  kid == 9 ? 1 :
  kid == 10 ? 3 :
  kid == 11 ? 4 :
  kid == 12 ? 3 :
  0;

fn match_key(s:ints, len:int) -> int =
  (len == 7 && r(s, 128) == 36 && r(s, 129) == 115 && r(s, 130) == 99 && r(s, 131) == 104 && r(s, 132) == 101 && r(s, 133) == 109 && r(s, 134) == 97) ? 0 :
  (len == 5 && r(s, 128) == 101 && r(s, 129) == 110 && r(s, 130) == 116 && r(s, 131) == 114 && r(s, 132) == 121) ? 1 :
  (len == 6 && r(s, 128) == 111 && r(s, 129) == 117 && r(s, 130) == 116 && r(s, 131) == 112 && r(s, 132) == 117 && r(s, 133) == 116) ? 2 :
  (len == 4 && r(s, 128) == 109 && r(s, 129) == 111 && r(s, 130) == 100 && r(s, 131) == 101) ? 3 :
  (len == 6 && r(s, 128) == 116 && r(s, 129) == 97 && r(s, 130) == 114 && r(s, 131) == 103 && r(s, 132) == 101 && r(s, 133) == 116) ? 4 :
  (len == 7 && r(s, 128) == 114 && r(s, 129) == 101 && r(s, 130) == 115 && r(s, 131) == 111 && r(s, 132) == 108 && r(s, 133) == 118 && r(s, 134) == 101) ? 5 :
  (len == 6 && r(s, 128) == 109 && r(s, 129) == 111 && r(s, 130) == 100 && r(s, 131) == 117 && r(s, 132) == 108 && r(s, 133) == 101) ? 6 :
  (len == 7 && r(s, 128) == 112 && r(s, 129) == 108 && r(s, 130) == 117 && r(s, 131) == 103 && r(s, 132) == 105 && r(s, 133) == 110 && r(s, 134) == 115) ? 7 :
  (len == 12 && r(s, 128) == 111 && r(s, 129) == 112 && r(s, 130) == 116 && r(s, 131) == 105 && r(s, 132) == 109 && r(s, 133) == 105 && r(s, 134) == 122 && r(s, 135) == 97 && r(s, 136) == 116 && r(s, 137) == 105 && r(s, 138) == 111 && r(s, 139) == 110) ? 8 :
  (len == 7 && r(s, 128) == 100 && r(s, 129) == 101 && r(s, 130) == 118 && r(s, 131) == 116 && r(s, 132) == 111 && r(s, 133) == 111 && r(s, 134) == 108) ? 9 :
  (len == 9 && r(s, 128) == 100 && r(s, 129) == 101 && r(s, 130) == 118 && r(s, 131) == 83 && r(s, 132) == 101 && r(s, 133) == 114 && r(s, 134) == 118 && r(s, 135) == 101 && r(s, 136) == 114) ? 10 :
  (len == 9 && r(s, 128) == 101 && r(s, 129) == 120 && r(s, 130) == 116 && r(s, 131) == 101 && r(s, 132) == 114 && r(s, 133) == 110 && r(s, 134) == 97 && r(s, 135) == 108 && r(s, 136) == 115) ? 11 :
  (len == 11 && r(s, 128) == 101 && r(s, 129) == 120 && r(s, 130) == 112 && r(s, 131) == 101 && r(s, 132) == 114 && r(s, 133) == 105 && r(s, 134) == 109 && r(s, 135) == 101 && r(s, 136) == 110 && r(s, 137) == 116 && r(s, 138) == 115) ? 12 :
  -1;

fn match_enum(s:ints, len:int) -> int =
  (len == 11 && r(s, 128) == 100 && r(s, 129) == 101 && r(s, 130) == 118 && r(s, 131) == 101 && r(s, 132) == 108 && r(s, 133) == 111 && r(s, 134) == 112 && r(s, 135) == 109 && r(s, 136) == 101 && r(s, 137) == 110 && r(s, 138) == 116) ? 0 :
  (len == 10 && r(s, 128) == 112 && r(s, 129) == 114 && r(s, 130) == 111 && r(s, 131) == 100 && r(s, 132) == 117 && r(s, 133) == 99 && r(s, 134) == 116 && r(s, 135) == 105 && r(s, 136) == 111 && r(s, 137) == 110) ? 1 :
  (len == 4 && r(s, 128) == 110 && r(s, 129) == 111 && r(s, 130) == 110 && r(s, 131) == 101) ? 2 :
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
      let eid = match_enum(s1, r(s1, 79)) in
      eid < 0 ? set_err(s1, 34) : w(s1, 78, next_state)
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
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 34) in
  let s7 = w(s6, 263, 58) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 100) in
  let s10 = w(s9, 266, 101) in
  let s11 = w(s10, 267, 118) in
  let s12 = w(s11, 268, 101) in
  let s13 = w(s12, 269, 108) in
  let s14 = w(s13, 270, 111) in
  let s15 = w(s14, 271, 112) in
  let s16 = w(s15, 272, 109) in
  let s17 = w(s16, 273, 101) in
  let s18 = w(s17, 274, 110) in
  let s19 = w(s18, 275, 116) in
  let s20 = w(s19, 276, 34) in
  w(s20, 277, 125);

fn load_c1(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 34) in
  let s7 = w(s6, 263, 58) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 112) in
  let s10 = w(s9, 266, 114) in
  let s11 = w(s10, 267, 111) in
  let s12 = w(s11, 268, 100) in
  let s13 = w(s12, 269, 117) in
  let s14 = w(s13, 270, 99) in
  let s15 = w(s14, 271, 116) in
  let s16 = w(s15, 272, 105) in
  let s17 = w(s16, 273, 111) in
  let s18 = w(s17, 274, 110) in
  let s19 = w(s18, 275, 34) in
  w(s19, 276, 125);

fn load_c2(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 34) in
  let s7 = w(s6, 263, 58) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 110) in
  let s10 = w(s9, 266, 111) in
  let s11 = w(s10, 267, 110) in
  let s12 = w(s11, 268, 101) in
  let s13 = w(s12, 269, 34) in
  w(s13, 270, 125);

fn load_c3(s:ints) -> ints =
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
  let s20 = w(s19, 276, 114) in
  let s21 = w(s20, 277, 115) in
  let s22 = w(s21, 278, 112) in
  let s23 = w(s22, 279, 97) in
  let s24 = w(s23, 280, 99) in
  let s25 = w(s24, 281, 107) in
  let s26 = w(s25, 282, 46) in
  let s27 = w(s26, 283, 100) in
  let s28 = w(s27, 284, 101) in
  let s29 = w(s28, 285, 118) in
  let s30 = w(s29, 286, 47) in
  let s31 = w(s30, 287, 99) in
  let s32 = w(s31, 288, 111) in
  let s33 = w(s32, 289, 110) in
  let s34 = w(s33, 290, 102) in
  let s35 = w(s34, 291, 105) in
  let s36 = w(s35, 292, 103) in
  let s37 = w(s36, 293, 47) in
  let s38 = w(s37, 294, 115) in
  let s39 = w(s38, 295, 99) in
  let s40 = w(s39, 296, 104) in
  let s41 = w(s40, 297, 101) in
  let s42 = w(s41, 298, 109) in
  let s43 = w(s42, 299, 97) in
  let s44 = w(s43, 300, 46) in
  let s45 = w(s44, 301, 106) in
  let s46 = w(s45, 302, 115) in
  let s47 = w(s46, 303, 111) in
  let s48 = w(s47, 304, 110) in
  let s49 = w(s48, 305, 34) in
  let s50 = w(s49, 306, 44) in
  let s51 = w(s50, 307, 34) in
  let s52 = w(s51, 308, 109) in
  let s53 = w(s52, 309, 111) in
  let s54 = w(s53, 310, 100) in
  let s55 = w(s54, 311, 101) in
  let s56 = w(s55, 312, 34) in
  let s57 = w(s56, 313, 58) in
  let s58 = w(s57, 314, 34) in
  let s59 = w(s58, 315, 112) in
  let s60 = w(s59, 316, 114) in
  let s61 = w(s60, 317, 111) in
  let s62 = w(s61, 318, 100) in
  let s63 = w(s62, 319, 117) in
  let s64 = w(s63, 320, 99) in
  let s65 = w(s64, 321, 116) in
  let s66 = w(s65, 322, 105) in
  let s67 = w(s66, 323, 111) in
  let s68 = w(s67, 324, 110) in
  let s69 = w(s68, 325, 34) in
  w(s69, 326, 125);

fn load_c4(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 110) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 114) in
  let s6 = w(s5, 262, 121) in
  let s7 = w(s6, 263, 34) in
  let s8 = w(s7, 264, 58) in
  let s9 = w(s8, 265, 91) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 46) in
  let s12 = w(s11, 268, 47) in
  let s13 = w(s12, 269, 115) in
  let s14 = w(s13, 270, 114) in
  let s15 = w(s14, 271, 99) in
  let s16 = w(s15, 272, 47) in
  let s17 = w(s16, 273, 105) in
  let s18 = w(s17, 274, 110) in
  let s19 = w(s18, 275, 100) in
  let s20 = w(s19, 276, 101) in
  let s21 = w(s20, 277, 120) in
  let s22 = w(s21, 278, 46) in
  let s23 = w(s22, 279, 116) in
  let s24 = w(s23, 280, 115) in
  let s25 = w(s24, 281, 34) in
  let s26 = w(s25, 282, 93) in
  w(s26, 283, 125);

fn load_c5(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 111) in
  let s3 = w(s2, 259, 117) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 112) in
  let s6 = w(s5, 262, 117) in
  let s7 = w(s6, 263, 116) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 123) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 112) in
  let s13 = w(s12, 269, 97) in
  let s14 = w(s13, 270, 116) in
  let s15 = w(s14, 271, 104) in
  let s16 = w(s15, 272, 34) in
  let s17 = w(s16, 273, 58) in
  let s18 = w(s17, 274, 34) in
  let s19 = w(s18, 275, 100) in
  let s20 = w(s19, 276, 105) in
  let s21 = w(s20, 277, 115) in
  let s22 = w(s21, 278, 116) in
  let s23 = w(s22, 279, 34) in
  let s24 = w(s23, 280, 44) in
  let s25 = w(s24, 281, 34) in
  let s26 = w(s25, 282, 102) in
  let s27 = w(s26, 283, 105) in
  let s28 = w(s27, 284, 108) in
  let s29 = w(s28, 285, 101) in
  let s30 = w(s29, 286, 110) in
  let s31 = w(s30, 287, 97) in
  let s32 = w(s31, 288, 109) in
  let s33 = w(s32, 289, 101) in
  let s34 = w(s33, 290, 34) in
  let s35 = w(s34, 291, 58) in
  let s36 = w(s35, 292, 34) in
  let s37 = w(s36, 293, 98) in
  let s38 = w(s37, 294, 117) in
  let s39 = w(s38, 295, 110) in
  let s40 = w(s39, 296, 100) in
  let s41 = w(s40, 297, 108) in
  let s42 = w(s41, 298, 101) in
  let s43 = w(s42, 299, 46) in
  let s44 = w(s43, 300, 106) in
  let s45 = w(s44, 301, 115) in
  let s46 = w(s45, 302, 34) in
  let s47 = w(s46, 303, 125) in
  w(s47, 304, 125);

fn load_c6(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 97) in
  let s4 = w(s3, 260, 114) in
  let s5 = w(s4, 261, 103) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 116) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 119) in
  let s12 = w(s11, 268, 101) in
  let s13 = w(s12, 269, 98) in
  let s14 = w(s13, 270, 34) in
  w(s14, 271, 125);

fn load_c7(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 114) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 115) in
  let s5 = w(s4, 261, 111) in
  let s6 = w(s5, 262, 108) in
  let s7 = w(s6, 263, 118) in
  let s8 = w(s7, 264, 101) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 123) in
  let s12 = w(s11, 268, 34) in
  let s13 = w(s12, 269, 101) in
  let s14 = w(s13, 270, 120) in
  let s15 = w(s14, 271, 116) in
  let s16 = w(s15, 272, 101) in
  let s17 = w(s16, 273, 110) in
  let s18 = w(s17, 274, 115) in
  let s19 = w(s18, 275, 105) in
  let s20 = w(s19, 276, 111) in
  let s21 = w(s20, 277, 110) in
  let s22 = w(s21, 278, 115) in
  let s23 = w(s22, 279, 34) in
  let s24 = w(s23, 280, 58) in
  let s25 = w(s24, 281, 91) in
  let s26 = w(s25, 282, 34) in
  let s27 = w(s26, 283, 46) in
  let s28 = w(s27, 284, 116) in
  let s29 = w(s28, 285, 115) in
  let s30 = w(s29, 286, 34) in
  let s31 = w(s30, 287, 44) in
  let s32 = w(s31, 288, 34) in
  let s33 = w(s32, 289, 46) in
  let s34 = w(s33, 290, 106) in
  let s35 = w(s34, 291, 115) in
  let s36 = w(s35, 292, 34) in
  let s37 = w(s36, 293, 93) in
  let s38 = w(s37, 294, 125) in
  w(s38, 295, 125);

fn load_c8(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 117) in
  let s6 = w(s5, 262, 108) in
  let s7 = w(s6, 263, 101) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 123) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 114) in
  let s13 = w(s12, 269, 117) in
  let s14 = w(s13, 270, 108) in
  let s15 = w(s14, 271, 101) in
  let s16 = w(s15, 272, 115) in
  let s17 = w(s16, 273, 34) in
  let s18 = w(s17, 274, 58) in
  let s19 = w(s18, 275, 91) in
  let s20 = w(s19, 276, 93) in
  let s21 = w(s20, 277, 125) in
  w(s21, 278, 125);

fn load_c9(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 112) in
  let s3 = w(s2, 259, 108) in
  let s4 = w(s3, 260, 117) in
  let s5 = w(s4, 261, 103) in
  let s6 = w(s5, 262, 105) in
  let s7 = w(s6, 263, 110) in
  let s8 = w(s7, 264, 115) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 91) in
  let s12 = w(s11, 268, 93) in
  w(s12, 269, 125);

fn load_c10(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 111) in
  let s3 = w(s2, 259, 112) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 105) in
  let s6 = w(s5, 262, 109) in
  let s7 = w(s6, 263, 105) in
  let s8 = w(s7, 264, 122) in
  let s9 = w(s8, 265, 97) in
  let s10 = w(s9, 266, 116) in
  let s11 = w(s10, 267, 105) in
  let s12 = w(s11, 268, 111) in
  let s13 = w(s12, 269, 110) in
  let s14 = w(s13, 270, 34) in
  let s15 = w(s14, 271, 58) in
  let s16 = w(s15, 272, 123) in
  let s17 = w(s16, 273, 34) in
  let s18 = w(s17, 274, 109) in
  let s19 = w(s18, 275, 105) in
  let s20 = w(s19, 276, 110) in
  let s21 = w(s20, 277, 105) in
  let s22 = w(s21, 278, 109) in
  let s23 = w(s22, 279, 105) in
  let s24 = w(s23, 280, 122) in
  let s25 = w(s24, 281, 101) in
  let s26 = w(s25, 282, 34) in
  let s27 = w(s26, 283, 58) in
  let s28 = w(s27, 284, 116) in
  let s29 = w(s28, 285, 114) in
  let s30 = w(s29, 286, 117) in
  let s31 = w(s30, 287, 101) in
  let s32 = w(s31, 288, 125) in
  w(s32, 289, 125);

fn load_c11(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 100) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 118) in
  let s5 = w(s4, 261, 116) in
  let s6 = w(s5, 262, 111) in
  let s7 = w(s6, 263, 111) in
  let s8 = w(s7, 264, 108) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 115) in
  let s13 = w(s12, 269, 111) in
  let s14 = w(s13, 270, 117) in
  let s15 = w(s14, 271, 114) in
  let s16 = w(s15, 272, 99) in
  let s17 = w(s16, 273, 101) in
  let s18 = w(s17, 274, 45) in
  let s19 = w(s18, 275, 109) in
  let s20 = w(s19, 276, 97) in
  let s21 = w(s20, 277, 112) in
  let s22 = w(s21, 278, 34) in
  w(s22, 279, 125);

fn load_c12(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 100) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 118) in
  let s5 = w(s4, 261, 83) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 114) in
  let s8 = w(s7, 264, 118) in
  let s9 = w(s8, 265, 101) in
  let s10 = w(s9, 266, 114) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 58) in
  let s13 = w(s12, 269, 123) in
  let s14 = w(s13, 270, 34) in
  let s15 = w(s14, 271, 112) in
  let s16 = w(s15, 272, 111) in
  let s17 = w(s16, 273, 114) in
  let s18 = w(s17, 274, 116) in
  let s19 = w(s18, 275, 34) in
  let s20 = w(s19, 276, 58) in
  let s21 = w(s20, 277, 51) in
  let s22 = w(s21, 278, 48) in
  let s23 = w(s22, 279, 48) in
  let s24 = w(s23, 280, 48) in
  let s25 = w(s24, 281, 125) in
  w(s25, 282, 125);

fn load_c13(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 120) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 114) in
  let s7 = w(s6, 263, 110) in
  let s8 = w(s7, 264, 97) in
  let s9 = w(s8, 265, 108) in
  let s10 = w(s9, 266, 115) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 58) in
  let s13 = w(s12, 269, 91) in
  let s14 = w(s13, 270, 34) in
  let s15 = w(s14, 271, 114) in
  let s16 = w(s15, 272, 101) in
  let s17 = w(s16, 273, 97) in
  let s18 = w(s17, 274, 99) in
  let s19 = w(s18, 275, 116) in
  let s20 = w(s19, 276, 34) in
  let s21 = w(s20, 277, 44) in
  let s22 = w(s21, 278, 34) in
  let s23 = w(s22, 279, 114) in
  let s24 = w(s23, 280, 101) in
  let s25 = w(s24, 281, 97) in
  let s26 = w(s25, 282, 99) in
  let s27 = w(s26, 283, 116) in
  let s28 = w(s27, 284, 45) in
  let s29 = w(s28, 285, 100) in
  let s30 = w(s29, 286, 111) in
  let s31 = w(s30, 287, 109) in
  let s32 = w(s31, 288, 34) in
  let s33 = w(s32, 289, 93) in
  w(s33, 290, 125);

fn load_c14(s:ints) -> ints =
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
  let s16 = w(s15, 272, 34) in
  let s17 = w(s16, 273, 99) in
  let s18 = w(s17, 274, 115) in
  let s19 = w(s18, 275, 115) in
  let s20 = w(s19, 276, 34) in
  let s21 = w(s20, 277, 58) in
  let s22 = w(s21, 278, 116) in
  let s23 = w(s22, 279, 114) in
  let s24 = w(s23, 280, 117) in
  let s25 = w(s24, 281, 101) in
  let s26 = w(s25, 282, 125) in
  w(s26, 283, 125);

fn load_c15(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 34) in
  let s7 = w(s6, 263, 58) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 112) in
  let s10 = w(s9, 266, 114) in
  let s11 = w(s10, 267, 111) in
  let s12 = w(s11, 268, 100) in
  let s13 = w(s12, 269, 117) in
  let s14 = w(s13, 270, 99) in
  let s15 = w(s14, 271, 116) in
  let s16 = w(s15, 272, 105) in
  let s17 = w(s16, 273, 111) in
  let s18 = w(s17, 274, 110) in
  let s19 = w(s18, 275, 34) in
  let s20 = w(s19, 276, 44) in
  let s21 = w(s20, 277, 34) in
  let s22 = w(s21, 278, 101) in
  let s23 = w(s22, 279, 110) in
  let s24 = w(s23, 280, 116) in
  let s25 = w(s24, 281, 114) in
  let s26 = w(s25, 282, 121) in
  let s27 = w(s26, 283, 34) in
  let s28 = w(s27, 284, 58) in
  let s29 = w(s28, 285, 91) in
  let s30 = w(s29, 286, 34) in
  let s31 = w(s30, 287, 115) in
  let s32 = w(s31, 288, 114) in
  let s33 = w(s32, 289, 99) in
  let s34 = w(s33, 290, 47) in
  let s35 = w(s34, 291, 97) in
  let s36 = w(s35, 292, 112) in
  let s37 = w(s36, 293, 112) in
  let s38 = w(s37, 294, 46) in
  let s39 = w(s38, 295, 106) in
  let s40 = w(s39, 296, 115) in
  let s41 = w(s40, 297, 34) in
  let s42 = w(s41, 298, 93) in
  let s43 = w(s42, 299, 44) in
  let s44 = w(s43, 300, 34) in
  let s45 = w(s44, 301, 100) in
  let s46 = w(s45, 302, 101) in
  let s47 = w(s46, 303, 118) in
  let s48 = w(s47, 304, 116) in
  let s49 = w(s48, 305, 111) in
  let s50 = w(s49, 306, 111) in
  let s51 = w(s50, 307, 108) in
  let s52 = w(s51, 308, 34) in
  let s53 = w(s52, 309, 58) in
  let s54 = w(s53, 310, 34) in
  let s55 = w(s54, 311, 104) in
  let s56 = w(s55, 312, 105) in
  let s57 = w(s56, 313, 100) in
  let s58 = w(s57, 314, 100) in
  let s59 = w(s58, 315, 101) in
  let s60 = w(s59, 316, 110) in
  let s61 = w(s60, 317, 45) in
  let s62 = w(s61, 318, 115) in
  let s63 = w(s62, 319, 111) in
  let s64 = w(s63, 320, 117) in
  let s65 = w(s64, 321, 114) in
  let s66 = w(s65, 322, 99) in
  let s67 = w(s66, 323, 101) in
  let s68 = w(s67, 324, 45) in
  let s69 = w(s68, 325, 109) in
  let s70 = w(s69, 326, 97) in
  let s71 = w(s70, 327, 112) in
  let s72 = w(s71, 328, 34) in
  w(s72, 329, 125);

fn load_c16(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 111) in
  let s3 = w(s2, 259, 117) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 112) in
  let s6 = w(s5, 262, 117) in
  let s7 = w(s6, 263, 116) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 123) in
  let s11 = w(s10, 267, 125) in
  let s12 = w(s11, 268, 44) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 114) in
  let s15 = w(s14, 271, 101) in
  let s16 = w(s15, 272, 115) in
  let s17 = w(s16, 273, 111) in
  let s18 = w(s17, 274, 108) in
  let s19 = w(s18, 275, 118) in
  let s20 = w(s19, 276, 101) in
  let s21 = w(s20, 277, 34) in
  let s22 = w(s21, 278, 58) in
  let s23 = w(s22, 279, 123) in
  let s24 = w(s23, 280, 125) in
  let s25 = w(s24, 281, 44) in
  let s26 = w(s25, 282, 34) in
  let s27 = w(s26, 283, 109) in
  let s28 = w(s27, 284, 111) in
  let s29 = w(s28, 285, 100) in
  let s30 = w(s29, 286, 117) in
  let s31 = w(s30, 287, 108) in
  let s32 = w(s31, 288, 101) in
  let s33 = w(s32, 289, 34) in
  let s34 = w(s33, 290, 58) in
  let s35 = w(s34, 291, 123) in
  let s36 = w(s35, 292, 125) in
  w(s36, 293, 125);

fn load_c17(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 97) in
  let s4 = w(s3, 260, 114) in
  let s5 = w(s4, 261, 103) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 116) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 110) in
  let s12 = w(s11, 268, 111) in
  let s13 = w(s12, 269, 100) in
  let s14 = w(s13, 270, 101) in
  let s15 = w(s14, 271, 34) in
  let s16 = w(s15, 272, 44) in
  let s17 = w(s16, 273, 34) in
  let s18 = w(s17, 274, 111) in
  let s19 = w(s18, 275, 112) in
  let s20 = w(s19, 276, 116) in
  let s21 = w(s20, 277, 105) in
  let s22 = w(s21, 278, 109) in
  let s23 = w(s22, 279, 105) in
  let s24 = w(s23, 280, 122) in
  let s25 = w(s24, 281, 97) in
  let s26 = w(s25, 282, 116) in
  let s27 = w(s26, 283, 105) in
  let s28 = w(s27, 284, 111) in
  let s29 = w(s28, 285, 110) in
  let s30 = w(s29, 286, 34) in
  let s31 = w(s30, 287, 58) in
  let s32 = w(s31, 288, 123) in
  let s33 = w(s32, 289, 34) in
  let s34 = w(s33, 290, 115) in
  let s35 = w(s34, 291, 112) in
  let s36 = w(s35, 292, 108) in
  let s37 = w(s36, 293, 105) in
  let s38 = w(s37, 294, 116) in
  let s39 = w(s38, 295, 67) in
  let s40 = w(s39, 296, 104) in
  let s41 = w(s40, 297, 117) in
  let s42 = w(s41, 298, 110) in
  let s43 = w(s42, 299, 107) in
  let s44 = w(s43, 300, 115) in
  let s45 = w(s44, 301, 34) in
  let s46 = w(s45, 302, 58) in
  let s47 = w(s46, 303, 123) in
  let s48 = w(s47, 304, 125) in
  let s49 = w(s48, 305, 125) in
  w(s49, 306, 125);

fn load_c18(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 110) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 114) in
  let s6 = w(s5, 262, 121) in
  let s7 = w(s6, 263, 34) in
  let s8 = w(s7, 264, 58) in
  let s9 = w(s8, 265, 91) in
  let s10 = w(s9, 266, 93) in
  let s11 = w(s10, 267, 44) in
  let s12 = w(s11, 268, 34) in
  let s13 = w(s12, 269, 112) in
  let s14 = w(s13, 270, 108) in
  let s15 = w(s14, 271, 117) in
  let s16 = w(s15, 272, 103) in
  let s17 = w(s16, 273, 105) in
  let s18 = w(s17, 274, 110) in
  let s19 = w(s18, 275, 115) in
  let s20 = w(s19, 276, 34) in
  let s21 = w(s20, 277, 58) in
  let s22 = w(s21, 278, 91) in
  let s23 = w(s22, 279, 93) in
  let s24 = w(s23, 280, 44) in
  let s25 = w(s24, 281, 34) in
  let s26 = w(s25, 282, 101) in
  let s27 = w(s26, 283, 120) in
  let s28 = w(s27, 284, 116) in
  let s29 = w(s28, 285, 101) in
  let s30 = w(s29, 286, 114) in
  let s31 = w(s30, 287, 110) in
  let s32 = w(s31, 288, 97) in
  let s33 = w(s32, 289, 108) in
  let s34 = w(s33, 290, 115) in
  let s35 = w(s34, 291, 34) in
  let s36 = w(s35, 292, 58) in
  let s37 = w(s36, 293, 91) in
  let s38 = w(s37, 294, 93) in
  w(s38, 295, 125);

fn load_c19(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 10) in
  let s2 = w(s1, 258, 32) in
  let s3 = w(s2, 259, 32) in
  let s4 = w(s3, 260, 34) in
  let s5 = w(s4, 261, 109) in
  let s6 = w(s5, 262, 111) in
  let s7 = w(s6, 263, 100) in
  let s8 = w(s7, 264, 101) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 32) in
  let s12 = w(s11, 268, 34) in
  let s13 = w(s12, 269, 112) in
  let s14 = w(s13, 270, 114) in
  let s15 = w(s14, 271, 111) in
  let s16 = w(s15, 272, 100) in
  let s17 = w(s16, 273, 117) in
  let s18 = w(s17, 274, 99) in
  let s19 = w(s18, 275, 116) in
  let s20 = w(s19, 276, 105) in
  let s21 = w(s20, 277, 111) in
  let s22 = w(s21, 278, 110) in
  let s23 = w(s22, 279, 34) in
  let s24 = w(s23, 280, 44) in
  let s25 = w(s24, 281, 10) in
  let s26 = w(s25, 282, 32) in
  let s27 = w(s26, 283, 32) in
  let s28 = w(s27, 284, 34) in
  let s29 = w(s28, 285, 116) in
  let s30 = w(s29, 286, 97) in
  let s31 = w(s30, 287, 114) in
  let s32 = w(s31, 288, 103) in
  let s33 = w(s32, 289, 101) in
  let s34 = w(s33, 290, 116) in
  let s35 = w(s34, 291, 34) in
  let s36 = w(s35, 292, 58) in
  let s37 = w(s36, 293, 32) in
  let s38 = w(s37, 294, 34) in
  let s39 = w(s38, 295, 119) in
  let s40 = w(s39, 296, 101) in
  let s41 = w(s40, 297, 98) in
  let s42 = w(s41, 298, 34) in
  let s43 = w(s42, 299, 44) in
  let s44 = w(s43, 300, 10) in
  let s45 = w(s44, 301, 32) in
  let s46 = w(s45, 302, 32) in
  let s47 = w(s46, 303, 34) in
  let s48 = w(s47, 304, 100) in
  let s49 = w(s48, 305, 101) in
  let s50 = w(s49, 306, 118) in
  let s51 = w(s50, 307, 116) in
  let s52 = w(s51, 308, 111) in
  let s53 = w(s52, 309, 111) in
  let s54 = w(s53, 310, 108) in
  let s55 = w(s54, 311, 34) in
  let s56 = w(s55, 312, 58) in
  let s57 = w(s56, 313, 32) in
  let s58 = w(s57, 314, 34) in
  let s59 = w(s58, 315, 115) in
  let s60 = w(s59, 316, 111) in
  let s61 = w(s60, 317, 117) in
  let s62 = w(s61, 318, 114) in
  let s63 = w(s62, 319, 99) in
  let s64 = w(s63, 320, 101) in
  let s65 = w(s64, 321, 45) in
  let s66 = w(s65, 322, 109) in
  let s67 = w(s66, 323, 97) in
  let s68 = w(s67, 324, 112) in
  let s69 = w(s68, 325, 34) in
  let s70 = w(s69, 326, 10) in
  w(s70, 327, 125);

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
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 34) in
  let s7 = w(s6, 263, 58) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 105) in
  let s10 = w(s9, 266, 110) in
  let s11 = w(s10, 267, 118) in
  let s12 = w(s11, 268, 97) in
  let s13 = w(s12, 269, 108) in
  let s14 = w(s13, 270, 105) in
  let s15 = w(s14, 271, 100) in
  let s16 = w(s15, 272, 34) in
  w(s16, 273, 125);

fn load_c29(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 34) in
  let s7 = w(s6, 263, 58) in
  let s8 = w(s7, 264, 49) in
  let s9 = w(s8, 265, 50) in
  let s10 = w(s9, 266, 51) in
  w(s10, 267, 125);

fn load_c30(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 34) in
  let s7 = w(s6, 263, 58) in
  let s8 = w(s7, 264, 116) in
  let s9 = w(s8, 265, 114) in
  let s10 = w(s9, 266, 117) in
  let s11 = w(s10, 267, 101) in
  w(s11, 268, 125);

fn load_c31(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 34) in
  let s7 = w(s6, 263, 58) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 34) in
  w(s9, 266, 125);

fn load_c32(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 110) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 114) in
  let s6 = w(s5, 262, 121) in
  let s7 = w(s6, 263, 34) in
  let s8 = w(s7, 264, 58) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 115) in
  let s11 = w(s10, 267, 114) in
  let s12 = w(s11, 268, 99) in
  let s13 = w(s12, 269, 47) in
  let s14 = w(s13, 270, 105) in
  let s15 = w(s14, 271, 110) in
  let s16 = w(s15, 272, 100) in
  let s17 = w(s16, 273, 101) in
  let s18 = w(s17, 274, 120) in
  let s19 = w(s18, 275, 46) in
  let s20 = w(s19, 276, 116) in
  let s21 = w(s20, 277, 115) in
  let s22 = w(s21, 278, 34) in
  w(s22, 279, 125);

fn load_c33(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 112) in
  let s3 = w(s2, 259, 108) in
  let s4 = w(s3, 260, 117) in
  let s5 = w(s4, 261, 103) in
  let s6 = w(s5, 262, 105) in
  let s7 = w(s6, 263, 110) in
  let s8 = w(s7, 264, 115) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 123) in
  let s12 = w(s11, 268, 125) in
  w(s12, 269, 125);

fn load_c34(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 120) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 114) in
  let s7 = w(s6, 263, 110) in
  let s8 = w(s7, 264, 97) in
  let s9 = w(s8, 265, 108) in
  let s10 = w(s9, 266, 115) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 58) in
  let s13 = w(s12, 269, 34) in
  let s14 = w(s13, 270, 114) in
  let s15 = w(s14, 271, 101) in
  let s16 = w(s15, 272, 97) in
  let s17 = w(s16, 273, 99) in
  let s18 = w(s17, 274, 116) in
  let s19 = w(s18, 275, 34) in
  w(s19, 276, 125);

fn load_c35(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 111) in
  let s3 = w(s2, 259, 117) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 112) in
  let s6 = w(s5, 262, 117) in
  let s7 = w(s6, 263, 116) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 91) in
  let s11 = w(s10, 267, 93) in
  w(s11, 268, 125);

fn load_c36(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 114) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 115) in
  let s5 = w(s4, 261, 111) in
  let s6 = w(s5, 262, 108) in
  let s7 = w(s6, 263, 118) in
  let s8 = w(s7, 264, 101) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 121) in
  let s13 = w(s12, 269, 101) in
  let s14 = w(s13, 270, 115) in
  let s15 = w(s14, 271, 34) in
  w(s15, 272, 125);

fn load_c37(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 117) in
  let s6 = w(s5, 262, 108) in
  let s7 = w(s6, 263, 101) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 49) in
  let s11 = w(s10, 267, 50) in
  let s12 = w(s11, 268, 51) in
  w(s12, 269, 125);

fn load_c38(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 111) in
  let s3 = w(s2, 259, 112) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 105) in
  let s6 = w(s5, 262, 109) in
  let s7 = w(s6, 263, 105) in
  let s8 = w(s7, 264, 122) in
  let s9 = w(s8, 265, 97) in
  let s10 = w(s9, 266, 116) in
  let s11 = w(s10, 267, 105) in
  let s12 = w(s11, 268, 111) in
  let s13 = w(s12, 269, 110) in
  let s14 = w(s13, 270, 34) in
  let s15 = w(s14, 271, 58) in
  let s16 = w(s15, 272, 102) in
  let s17 = w(s16, 273, 97) in
  let s18 = w(s17, 274, 108) in
  let s19 = w(s18, 275, 115) in
  let s20 = w(s19, 276, 101) in
  w(s20, 277, 125);

fn load_c39(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 100) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 118) in
  let s5 = w(s4, 261, 83) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 114) in
  let s8 = w(s7, 264, 118) in
  let s9 = w(s8, 265, 101) in
  let s10 = w(s9, 266, 114) in
  let s11 = w(s10, 267, 34) in
  let s12 = w(s11, 268, 58) in
  let s13 = w(s12, 269, 91) in
  let s14 = w(s13, 270, 93) in
  w(s14, 271, 125);

fn load_c40(s:ints) -> ints =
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
  let s15 = w(s14, 271, 116) in
  let s16 = w(s15, 272, 114) in
  let s17 = w(s16, 273, 117) in
  let s18 = w(s17, 274, 101) in
  w(s18, 275, 125);

fn load_c41(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 97) in
  let s4 = w(s3, 260, 114) in
  let s5 = w(s4, 261, 103) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 116) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 49) in
  let s11 = w(s10, 267, 50) in
  let s12 = w(s11, 268, 51) in
  w(s12, 269, 125);

fn load_c42(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 100) in
  let s3 = w(s2, 259, 101) in
  let s4 = w(s3, 260, 118) in
  let s5 = w(s4, 261, 116) in
  let s6 = w(s5, 262, 111) in
  let s7 = w(s6, 263, 111) in
  let s8 = w(s7, 264, 108) in
  let s9 = w(s8, 265, 34) in
  let s10 = w(s9, 266, 58) in
  let s11 = w(s10, 267, 102) in
  let s12 = w(s11, 268, 97) in
  let s13 = w(s12, 269, 108) in
  let s14 = w(s13, 270, 115) in
  let s15 = w(s14, 271, 101) in
  w(s15, 272, 125);

fn load_c43(s:ints) -> ints =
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

fn load_c44(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 109) in
  let s3 = w(s2, 259, 111) in
  let s4 = w(s3, 260, 100) in
  let s5 = w(s4, 261, 101) in
  let s6 = w(s5, 262, 34) in
  let s7 = w(s6, 263, 58) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 100) in
  let s10 = w(s9, 266, 101) in
  let s11 = w(s10, 267, 118) in
  let s12 = w(s11, 268, 101) in
  let s13 = w(s12, 269, 108) in
  let s14 = w(s13, 270, 111) in
  let s15 = w(s14, 271, 112) in
  let s16 = w(s15, 272, 109) in
  let s17 = w(s16, 273, 101) in
  let s18 = w(s17, 274, 110) in
  let s19 = w(s18, 275, 116) in
  let s20 = w(s19, 276, 34) in
  let s21 = w(s20, 277, 44) in
  let s22 = w(s21, 278, 34) in
  let s23 = w(s22, 279, 109) in
  let s24 = w(s23, 280, 111) in
  let s25 = w(s24, 281, 100) in
  let s26 = w(s25, 282, 101) in
  let s27 = w(s26, 283, 34) in
  let s28 = w(s27, 284, 58) in
  let s29 = w(s28, 285, 34) in
  let s30 = w(s29, 286, 112) in
  let s31 = w(s30, 287, 114) in
  let s32 = w(s31, 288, 111) in
  let s33 = w(s32, 289, 100) in
  let s34 = w(s33, 290, 117) in
  let s35 = w(s34, 291, 99) in
  let s36 = w(s35, 292, 116) in
  let s37 = w(s36, 293, 105) in
  let s38 = w(s37, 294, 111) in
  let s39 = w(s38, 295, 110) in
  let s40 = w(s39, 296, 34) in
  w(s40, 297, 125);

fn load_c45(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 97) in
  let s4 = w(s3, 260, 114) in
  let s5 = w(s4, 261, 103) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 116) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 119) in
  let s12 = w(s11, 268, 101) in
  let s13 = w(s12, 269, 98) in
  let s14 = w(s13, 270, 34) in
  let s15 = w(s14, 271, 44) in
  w(s15, 272, 125);

fn load_c46(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 101) in
  let s3 = w(s2, 259, 110) in
  let s4 = w(s3, 260, 116) in
  let s5 = w(s4, 261, 114) in
  let s6 = w(s5, 262, 121) in
  let s7 = w(s6, 263, 34) in
  let s8 = w(s7, 264, 58) in
  let s9 = w(s8, 265, 91) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 97) in
  let s12 = w(s11, 268, 34) in
  let s13 = w(s12, 269, 44) in
  let s14 = w(s13, 270, 93) in
  w(s14, 271, 125);

fn load_c47(s:ints) -> ints =
  let s0 = w(s, 256, 123) in
  let s1 = w(s0, 257, 34) in
  let s2 = w(s1, 258, 116) in
  let s3 = w(s2, 259, 97) in
  let s4 = w(s3, 260, 114) in
  let s5 = w(s4, 261, 103) in
  let s6 = w(s5, 262, 101) in
  let s7 = w(s6, 263, 116) in
  let s8 = w(s7, 264, 34) in
  let s9 = w(s8, 265, 58) in
  let s10 = w(s9, 266, 34) in
  let s11 = w(s10, 267, 119) in
  let s12 = w(s11, 268, 101) in
  let s13 = w(s12, 269, 98) in
  let s14 = w(s13, 270, 1) in
  let s15 = w(s14, 271, 120) in
  let s16 = w(s15, 272, 34) in
  w(s16, 273, 125);

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 22, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 21, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 15, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 71, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 28, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 49, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 16, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 40, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 23, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 14, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 34, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 24, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 27, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 35, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 28, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 74, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 38, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 51, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 40, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 72, 1) in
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
  let r28 = run_case(l28, 28, 18, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 12, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 13, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 11, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 24, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 14, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 21, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 13, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 17, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 14, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 22, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 16, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 20, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 14, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 17, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 14, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 42, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 17, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 16, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 18, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
