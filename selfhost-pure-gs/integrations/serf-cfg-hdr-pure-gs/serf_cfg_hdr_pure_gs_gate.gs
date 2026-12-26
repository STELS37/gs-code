// Standalone pure-GS zero-libc HashiCorp Serf agent JSON config validator
// Subsystem: selfhost-pure-gs/integrations/serf-cfg-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..1023     input bytes
//   1024..1045  parser state scalars
//   1050..1113  container stack (1=object, 2=array)
//   7936..7943  output header (pass_all, passed, total, 999, 1, 1, 1, 0x53455246)
//   7944..7987  per-test pass flags (44 tests)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 10 || b == 13) ? 1 : 0;
fn is_ctrl_out(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn is_ctrl_in(b:int) -> int = (b < 32 || b >= 127) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_hex(b:int) -> int = ((b >= 48 && b <= 57) || (b >= 65 && b <= 70) || (b >= 97 && b <= 102)) ? 1 : 0;
fn is_esc(b:int) -> int = (b == 34 || b == 92 || b == 47 || b == 98 || b == 102 || b == 110 || b == 114 || b == 116) ? 1 : 0;
fn is_delim(b:int) -> int = (is_ws(b) == 1 || b == 44 || b == 125 || b == 93) ? 1 : 0;

fn match_key(s:ints, ks:int, kl:int) -> int =
  let c0 = rd(s, ks) in
  let c1 = kl > 1 ? rd(s, ks + 1) : 0 in
  let c2 = kl > 2 ? rd(s, ks + 2) : 0 in
  let c3 = kl > 3 ? rd(s, ks + 3) : 0 in
  let c4 = kl > 4 ? rd(s, ks + 4) : 0 in
  let c5 = kl > 5 ? rd(s, ks + 5) : 0 in
  let c6 = kl > 6 ? rd(s, ks + 6) : 0 in
  let c7 = kl > 7 ? rd(s, ks + 7) : 0 in
  let c8 = kl > 8 ? rd(s, ks + 8) : 0 in
  let c9 = kl > 9 ? rd(s, ks + 9) : 0 in
  let c10 = kl > 10 ? rd(s, ks + 10) : 0 in
  let c11 = kl > 11 ? rd(s, ks + 11) : 0 in
  let c12 = kl > 12 ? rd(s, ks + 12) : 0 in
  let c13 = kl > 13 ? rd(s, ks + 13) : 0 in
  let c14 = kl > 14 ? rd(s, ks + 14) : 0 in
  let c15 = kl > 15 ? rd(s, ks + 15) : 0 in
  let c16 = kl > 16 ? rd(s, ks + 16) : 0 in
  let c17 = kl > 17 ? rd(s, ks + 17) : 0 in
  (kl == 9 && c0 == 110 && c1 == 111 && c2 == 100 && c3 == 101 && c4 == 95 && c5 == 110 && c6 == 97 && c7 == 109 && c8 == 101) ? 0 :
  (kl == 4 && c0 == 98 && c1 == 105 && c2 == 110 && c3 == 100) ? 1 :
  (kl == 9 && c0 == 97 && c1 == 100 && c2 == 118 && c3 == 101 && c4 == 114 && c5 == 116 && c6 == 105 && c7 == 115 && c8 == 101) ? 2 :
  (kl == 8 && c0 == 114 && c1 == 112 && c2 == 99 && c3 == 95 && c4 == 97 && c5 == 100 && c6 == 100 && c7 == 114) ? 3 :
  (kl == 11 && c0 == 101 && c1 == 110 && c2 == 99 && c3 == 114 && c4 == 121 && c5 == 112 && c6 == 116 && c7 == 95 && c8 == 107 && c9 == 101 && c10 == 121) ? 4 :
  (kl == 14 && c0 == 101 && c1 == 118 && c2 == 101 && c3 == 110 && c4 == 116 && c5 == 95 && c6 == 104 && c7 == 97 && c8 == 110 && c9 == 100 && c10 == 108 && c11 == 101 && c12 == 114 && c13 == 115) ? 5 :
  (kl == 4 && c0 == 116 && c1 == 97 && c2 == 103 && c3 == 115) ? 6 :
  (kl == 9 && c0 == 108 && c1 == 111 && c2 == 103 && c3 == 95 && c4 == 108 && c5 == 101 && c6 == 118 && c7 == 101 && c8 == 108) ? 7 :
  (kl == 8 && c0 == 112 && c1 == 114 && c2 == 111 && c3 == 116 && c4 == 111 && c5 == 99 && c6 == 111 && c7 == 108) ? 8 :
  (kl == 10 && c0 == 114 && c1 == 101 && c2 == 116 && c3 == 114 && c4 == 121 && c5 == 95 && c6 == 106 && c7 == 111 && c8 == 105 && c9 == 110) ? 9 :
  (kl == 14 && c0 == 114 && c1 == 101 && c2 == 116 && c3 == 114 && c4 == 121 && c5 == 95 && c6 == 105 && c7 == 110 && c8 == 116 && c9 == 101 && c10 == 114 && c11 == 118 && c12 == 97 && c13 == 108) ? 10 :
  (kl == 13 && c0 == 115 && c1 == 110 && c2 == 97 && c3 == 112 && c4 == 115 && c5 == 104 && c6 == 111 && c7 == 116 && c8 == 95 && c9 == 112 && c10 == 97 && c11 == 116 && c12 == 104) ? 11 :
  (kl == 18 && c0 == 114 && c1 == 101 && c2 == 106 && c3 == 111 && c4 == 105 && c5 == 110 && c6 == 95 && c7 == 97 && c8 == 102 && c9 == 116 && c10 == 101 && c11 == 114 && c12 == 95 && c13 == 108 && c14 == 101 && c15 == 97 && c16 == 118 && c17 == 101) ? 12 :
  (kl == 18 && c0 == 108 && c1 == 101 && c2 == 97 && c3 == 118 && c4 == 101 && c5 == 95 && c6 == 111 && c7 == 110 && c8 == 95 && c9 == 116 && c10 == 101 && c11 == 114 && c12 == 109 && c13 == 105 && c14 == 110 && c15 == 97 && c16 == 116 && c17 == 101) ? 13 :
  -1;

fn key_type(kid:int) -> int =
  kid == 0 ? 1 :
  kid == 1 ? 1 :
  kid == 2 ? 1 :
  kid == 3 ? 1 :
  kid == 4 ? 1 :
  kid == 5 ? 2 :
  kid == 6 ? 3 :
  kid == 7 ? 1 :
  kid == 8 ? 4 :
  kid == 9 ? 2 :
  kid == 10 ? 1 :
  kid == 11 ? 1 :
  kid == 12 ? 5 :
  kid == 13 ? 5 :
  0;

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
  kid == 13 ? 8192 :
  0;

fn has_bit(mask:int, bit:int) -> int =
  let q = bit == 0 ? 0 : mask / bit in
  bit == 0 ? 0 : (q - (q / 2) * 2 == 1 ? 1 : 0);

fn set_err(s:ints, code:int) -> ints = wr(s, 1025, code);

fn push_ctr_ok(s:ints, d:int, kind:int) -> ints =
  let s1 = wr(s, 1050 + d, kind) in
  wr(s1, 1026, d + 1);

fn push_ctr(s:ints, kind:int) -> ints =
  let d = rd(s, 1026) in
  d >= 64 ? set_err(s, 20) : push_ctr_ok(s, d, kind);

fn pop_ctr_done(s:ints, nd:int) -> ints =
  let par = nd == 0 ? 0 : rd(s, 1050 + nd - 1) in
  let nst = nd == 0 ? 13 : (par == 1 ? 5 : 6) in
  wr(s, 1024, nst);

fn pop_ctr_ok(s:ints, nd:int) -> ints =
  let s1 = wr(s, 1026, nd) in
  pop_ctr_done(s1, nd);

fn pop_ctr(s:ints, want:int) -> ints =
  let d = rd(s, 1026) in
  let top = d > 0 ? rd(s, 1050 + d - 1) : 0 in
  d <= 0 ? set_err(s, 21) :
  top != want ? set_err(s, 22) : pop_ctr_ok(s, d - 1);

fn lit_want_char(lid:int, pos:int) -> int =
  lid == 1 ? (pos == 1 ? 114 : pos == 2 ? 117 : pos == 3 ? 101 : 0) :
  lid == 2 ? (pos == 1 ? 97 : pos == 2 ? 108 : pos == 3 ? 115 : pos == 4 ? 101 : 0) :
  lid == 3 ? (pos == 1 ? 117 : pos == 2 ? 108 : pos == 3 ? 108 : 0) : 0;

fn lit_len(lid:int) -> int = lid == 2 ? 5 : 4;

fn finish_key_top_ok(s:ints, kid:int, mask:int, bit:int) -> ints =
  let ntop = rd(s, 1028) in
  let kt = key_type(kid) in
  let s1 = wr(s, 1027, mask + bit) in
  let s2 = wr(s1, 1028, ntop + 1) in
  let s3 = wr(s2, 1031, kid) in
  let s4 = wr(s3, 1039, kt) in
  wr(s4, 1024, 3);

fn finish_key_top(s:ints, ks:int, kl:int) -> ints =
  let kid = kl <= 0 ? -2 : match_key(s, ks, kl) in
  let bit = kid >= 0 ? key_bit(kid) : 0 in
  let mask = rd(s, 1027) in
  let dup = has_bit(mask, bit) in
  kl <= 0 ? set_err(s, 30) :
  kid < 0 ? set_err(s, 31) :
  dup == 1 ? set_err(s, 32) : finish_key_top_ok(s, kid, mask, bit);

fn finish_key(s:ints, i:int) -> ints =
  let d = rd(s, 1026) in
  let ks = rd(s, 1029) in
  let kl = i - ks in
  d == 1 ? finish_key_top(s, ks, kl) :
  (kl <= 0 ? set_err(s, 33) : wr(s, 1024, 3));

fn open_root_obj(s:ints) -> ints =
  let s1 = push_ctr(s, 1) in
  let s2 = wr(s1, 1037, 0) in
  wr(s2, 1024, 1);

fn step_wait_root(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 123 ? open_root_obj(s) : set_err(s, 1);

fn start_obj_key(s:ints, i:int) -> ints =
  let s1 = wr(s, 1029, i + 1) in
  let s2 = wr(s1, 1037, 0) in
  let s3 = wr(s2, 1041, 1) in
  wr(s3, 1024, 2);

fn step_obj_key_or_end(s:ints, b:int, i:int) -> ints =
  let nc = rd(s, 1037) in
  is_ws(b) == 1 ? s :
  b == 125 ? (nc == 1 ? set_err(s, 2) : pop_ctr(s, 1)) :
  b == 34 ? start_obj_key(s, i) : set_err(s, 3);

fn enter_esc(s:ints, ret:int) -> ints =
  let s1 = wr(s, 1040, ret) in
  wr(s1, 1024, 8);

fn step_obj_key_str(s:ints, b:int, i:int) -> ints =
  is_ctrl_in(b) == 1 ? set_err(s, 4) :
  b == 92 ? enter_esc(s, 2) :
  b == 34 ? finish_key(s, i) : s;

fn step_wait_colon(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 58 ? wr(s, 1024, 4) : set_err(s, 5);

fn check_top_type(d:int, exp:int, got:int) -> int =
  d != 1 ? 1 : (exp == got ? 1 : 0);

fn sv_str(s:ints) -> ints =
  let s1 = wr(s, 1037, 0) in
  let s2 = wr(s1, 1041, 0) in
  wr(s2, 1024, 7);

fn sv_obj(s:ints) -> ints =
  let s1 = wr(s, 1037, 0) in
  let s2 = push_ctr(s1, 1) in
  wr(s2, 1024, 1);

fn sv_arr(s:ints) -> ints =
  let s1 = wr(s, 1037, 0) in
  let s2 = push_ctr(s1, 2) in
  wr(s2, 1024, 12);

fn sv_lit(s:ints, lid:int) -> ints =
  let s1 = wr(s, 1037, 0) in
  let s2 = wr(s1, 1035, lid) in
  let s3 = wr(s2, 1036, 1) in
  wr(s3, 1024, 11);

fn sv_num(s:ints, b:int) -> ints =
  let sub = b == 45 ? 0 : (b == 48 ? 1 : 2) in
  let s1 = wr(s, 1037, 0) in
  let s2 = wr(s1, 1034, sub) in
  wr(s2, 1024, 10);

fn start_val(s:ints, b:int, from_arr:int) -> ints =
  let d = rd(s, 1026) in
  let exp = rd(s, 1039) in
  let chk_d = from_arr == 1 ? 0 : d in
  b == 34 ? (check_top_type(chk_d, exp, 1) == 0 ? set_err(s, 40) : sv_str(s)) :
  b == 123 ? (check_top_type(chk_d, exp, 3) == 0 ? set_err(s, 41) : sv_obj(s)) :
  b == 91 ? (check_top_type(chk_d, exp, 2) == 0 ? set_err(s, 42) : sv_arr(s)) :
  b == 116 ? (check_top_type(chk_d, exp, 5) == 0 ? set_err(s, 43) : sv_lit(s, 1)) :
  b == 102 ? (check_top_type(chk_d, exp, 5) == 0 ? set_err(s, 44) : sv_lit(s, 2)) :
  b == 110 ? (check_top_type(chk_d, exp, 6) == 0 ? set_err(s, 45) : sv_lit(s, 3)) :
  (b == 45 || is_digit(b) == 1) ? (check_top_type(chk_d, exp, 4) == 0 ? set_err(s, 46) : sv_num(s, b)) :
  set_err(s, 6);

fn step_wait_val(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s : start_val(s, b, 0);

fn step_arr_val_or_end(s:ints, b:int) -> ints =
  let nc = rd(s, 1037) in
  is_ws(b) == 1 ? s :
  b == 93 ? (nc == 1 ? set_err(s, 7) : pop_ctr(s, 2)) :
  start_val(s, b, 1);

fn after_val_state(s:ints) -> ints =
  let d = rd(s, 1026) in
  let par = d > 0 ? rd(s, 1050 + d - 1) : 0 in
  let nst = par == 1 ? 5 : 6 in
  wr(s, 1024, nst);

fn set_comma(s:ints, nst:int) -> ints =
  let s1 = wr(s, 1037, 1) in
  wr(s1, 1024, nst);

fn step_obj_after(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 44 ? set_comma(s, 1) :
  b == 125 ? pop_ctr(s, 1) : set_err(s, 8);

fn step_arr_after(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 44 ? set_comma(s, 12) :
  b == 93 ? pop_ctr(s, 2) : set_err(s, 9);

fn step_val_str(s:ints, b:int) -> ints =
  is_ctrl_in(b) == 1 ? set_err(s, 10) :
  b == 92 ? enter_esc(s, 7) :
  b == 34 ? after_val_state(s) : s;

fn enter_uni(s:ints) -> ints =
  let s1 = wr(s, 1033, 4) in
  wr(s1, 1024, 9);

fn step_esc(s:ints, b:int) -> ints =
  let ret = rd(s, 1040) in
  b == 117 ? enter_uni(s) :
  is_esc(b) == 1 ? wr(s, 1024, ret) : set_err(s, 11);

fn step_uni_ok(s:ints) -> ints =
  let rem = rd(s, 1033) - 1 in
  let ret = rd(s, 1040) in
  let s1 = wr(s, 1033, rem) in
  rem == 0 ? wr(s1, 1024, ret) : s1;

fn step_uni(s:ints, b:int) -> ints =
  is_hex(b) == 0 ? set_err(s, 12) : step_uni_ok(s);

fn step_lit(s:ints, b:int) -> ints =
  let lid = rd(s, 1035) in
  let pos = rd(s, 1036) in
  let want = lit_want_char(lid, pos) in
  let npos = pos + 1 in
  let llen = lit_len(lid) in
  b != want ? set_err(s, 13) :
  npos == llen ? after_val_state(s) : wr(s, 1036, npos);

fn step_num_done_delim(s:ints, b:int) -> ints =
  let s1 = after_val_state(s) in
  let st = rd(s1, 1024) in
  st == 5 ? step_obj_after(s1, b) :
  st == 6 ? step_arr_after(s1, b) : set_err(s1, 14);

fn step_num_s0(s:ints, b:int) -> ints =
  b == 48 ? wr(s, 1034, 1) : (is_digit(b) == 1 ? wr(s, 1034, 2) : set_err(s, 15));

fn step_num_s1(s:ints, b:int) -> ints =
  b == 46 ? wr(s, 1034, 3) :
  (b == 101 || b == 69) ? wr(s, 1034, 5) :
  is_delim(b) == 1 ? step_num_done_delim(s, b) : set_err(s, 16);

fn step_num_s2(s:ints, b:int) -> ints =
  is_digit(b) == 1 ? s :
  b == 46 ? wr(s, 1034, 3) :
  (b == 101 || b == 69) ? wr(s, 1034, 5) :
  is_delim(b) == 1 ? step_num_done_delim(s, b) : set_err(s, 16);

fn step_num_s3(s:ints, b:int) -> ints =
  is_digit(b) == 1 ? wr(s, 1034, 4) : set_err(s, 17);

fn step_num_s4(s:ints, b:int) -> ints =
  is_digit(b) == 1 ? s :
  (b == 101 || b == 69) ? wr(s, 1034, 5) :
  is_delim(b) == 1 ? step_num_done_delim(s, b) : set_err(s, 17);

fn step_num_s5(s:ints, b:int) -> ints =
  (b == 43 || b == 45) ? wr(s, 1034, 6) :
  is_digit(b) == 1 ? wr(s, 1034, 7) : set_err(s, 18);

fn step_num_s6(s:ints, b:int) -> ints =
  is_digit(b) == 1 ? wr(s, 1034, 7) : set_err(s, 18);

fn step_num_s7(s:ints, b:int) -> ints =
  is_digit(b) == 1 ? s :
  is_delim(b) == 1 ? step_num_done_delim(s, b) : set_err(s, 18);

fn step_num(s:ints, b:int) -> ints =
  let sub = rd(s, 1034) in
  sub == 0 ? step_num_s0(s, b) :
  sub == 1 ? step_num_s1(s, b) :
  sub == 2 ? step_num_s2(s, b) :
  sub == 3 ? step_num_s3(s, b) :
  sub == 4 ? step_num_s4(s, b) :
  sub == 5 ? step_num_s5(s, b) :
  sub == 6 ? step_num_s6(s, b) :
  step_num_s7(s, b);

fn step_done(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s : set_err(s, 19);

fn step_byte(s:ints, i:int, ctx:int) -> ints =
  let err = rd(s, 1025) in
  let b = rd(s, i) in
  let st = rd(s, 1024) in
  let ctrl_bad = (st != 2 && st != 7 && st != 8 && st != 9 && is_ctrl_out(b) == 1) ? 1 : 0 in
  err != 0 ? s :
  ctrl_bad == 1 ? set_err(s, 90) :
  st == 0 ? step_wait_root(s, b) :
  st == 1 ? step_obj_key_or_end(s, b, i) :
  st == 2 ? step_obj_key_str(s, b, i) :
  st == 3 ? step_wait_colon(s, b) :
  st == 4 ? step_wait_val(s, b) :
  st == 5 ? step_obj_after(s, b) :
  st == 6 ? step_arr_after(s, b) :
  st == 7 ? step_val_str(s, b) :
  st == 8 ? step_esc(s, b) :
  st == 9 ? step_uni(s, b) :
  st == 10 ? step_num(s, b) :
  st == 11 ? step_lit(s, b) :
  st == 12 ? step_arr_val_or_end(s, b) :
  step_done(s, b);

fn init_state(s:ints) -> ints =
  let s1 = wr(s, 1024, 0) in
  let s2 = wr(s1, 1025, 0) in
  let s3 = wr(s2, 1026, 0) in
  let s4 = wr(s3, 1027, 0) in
  let s5 = wr(s4, 1028, 0) in
  let s6 = wr(s5, 1029, 0) in
  let s7 = wr(s6, 1030, 0) in
  let s8 = wr(s7, 1031, 0) in
  let s9 = wr(s8, 1032, 0) in
  let s10 = wr(s9, 1033, 0) in
  let s11 = wr(s10, 1034, 0) in
  let s12 = wr(s11, 1035, 0) in
  let s13 = wr(s12, 1036, 0) in
  let s14 = wr(s13, 1037, 0) in
  let s15 = wr(s14, 1039, 0) in
  let s16 = wr(s15, 1040, 0) in
  wr(s16, 1041, 0);

fn verify_buf(s:ints, n:int) -> ints =
  let s0 = init_state(s) in
  let s1 = (n <= 0 || n > 1024) ? set_err(s0, 98) : iterate(step_byte, n, s0, 0) in
  let err = rd(s1, 1025) in
  let st = rd(s1, 1024) in
  let d = rd(s1, 1026) in
  (err == 0 && (st != 13 || d != 0)) ? set_err(s1, 99) : s1;

fn record_test(s:ints, tid:int, exp:int) -> ints =
  let err = rd(s, 1025) in
  let got = err == 0 ? 1 : 0 in
  let ok = got == exp ? 1 : 0 in
  let p = rd(s, 7937) in
  let s1 = wr(s, 7944 + tid, ok) in
  wr(s1, 7937, p + ok);

fn load_t0(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 125) in
  s1;
fn load_t1(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 119) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 98) in
  let s18 = wr(s17, 18, 45) in
  let s19 = wr(s18, 19, 48) in
  let s20 = wr(s19, 20, 49) in
  let s21 = wr(s20, 21, 34) in
  let s22 = wr(s21, 22, 125) in
  s22;
fn load_t2(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 98) in
  let s3 = wr(s2, 3, 105) in
  let s4 = wr(s3, 4, 110) in
  let s5 = wr(s4, 5, 100) in
  let s6 = wr(s5, 6, 34) in
  let s7 = wr(s6, 7, 58) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 34) in
  let s10 = wr(s9, 10, 48) in
  let s11 = wr(s10, 11, 46) in
  let s12 = wr(s11, 12, 48) in
  let s13 = wr(s12, 13, 46) in
  let s14 = wr(s13, 14, 48) in
  let s15 = wr(s14, 15, 46) in
  let s16 = wr(s15, 16, 48) in
  let s17 = wr(s16, 17, 58) in
  let s18 = wr(s17, 18, 55) in
  let s19 = wr(s18, 19, 57) in
  let s20 = wr(s19, 20, 52) in
  let s21 = wr(s20, 21, 54) in
  let s22 = wr(s21, 22, 34) in
  let s23 = wr(s22, 23, 125) in
  s23;
fn load_t3(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 97) in
  let s3 = wr(s2, 3, 100) in
  let s4 = wr(s3, 4, 118) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 114) in
  let s7 = wr(s6, 7, 116) in
  let s8 = wr(s7, 8, 105) in
  let s9 = wr(s8, 9, 115) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 49) in
  let s16 = wr(s15, 16, 48) in
  let s17 = wr(s16, 17, 46) in
  let s18 = wr(s17, 18, 48) in
  let s19 = wr(s18, 19, 46) in
  let s20 = wr(s19, 20, 48) in
  let s21 = wr(s20, 21, 46) in
  let s22 = wr(s21, 22, 53) in
  let s23 = wr(s22, 23, 58) in
  let s24 = wr(s23, 24, 55) in
  let s25 = wr(s24, 25, 57) in
  let s26 = wr(s25, 26, 52) in
  let s27 = wr(s26, 27, 54) in
  let s28 = wr(s27, 28, 34) in
  let s29 = wr(s28, 29, 125) in
  s29;
fn load_t4(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 112) in
  let s4 = wr(s3, 4, 99) in
  let s5 = wr(s4, 5, 95) in
  let s6 = wr(s5, 6, 97) in
  let s7 = wr(s6, 7, 100) in
  let s8 = wr(s7, 8, 100) in
  let s9 = wr(s8, 9, 114) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 58) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 49) in
  let s15 = wr(s14, 15, 50) in
  let s16 = wr(s15, 16, 55) in
  let s17 = wr(s16, 17, 46) in
  let s18 = wr(s17, 18, 48) in
  let s19 = wr(s18, 19, 46) in
  let s20 = wr(s19, 20, 48) in
  let s21 = wr(s20, 21, 46) in
  let s22 = wr(s21, 22, 49) in
  let s23 = wr(s22, 23, 58) in
  let s24 = wr(s23, 24, 55) in
  let s25 = wr(s24, 25, 51) in
  let s26 = wr(s25, 26, 55) in
  let s27 = wr(s26, 27, 51) in
  let s28 = wr(s27, 28, 34) in
  let s29 = wr(s28, 29, 125) in
  s29;
fn load_t5(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 101) in
  let s3 = wr(s2, 3, 110) in
  let s4 = wr(s3, 4, 99) in
  let s5 = wr(s4, 5, 114) in
  let s6 = wr(s5, 6, 121) in
  let s7 = wr(s6, 7, 112) in
  let s8 = wr(s7, 8, 116) in
  let s9 = wr(s8, 9, 95) in
  let s10 = wr(s9, 10, 107) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 121) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 58) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 66) in
  let s18 = wr(s17, 18, 97) in
  let s19 = wr(s18, 19, 115) in
  let s20 = wr(s19, 20, 101) in
  let s21 = wr(s20, 21, 54) in
  let s22 = wr(s21, 22, 52) in
  let s23 = wr(s22, 23, 75) in
  let s24 = wr(s23, 24, 101) in
  let s25 = wr(s24, 25, 121) in
  let s26 = wr(s25, 26, 86) in
  let s27 = wr(s26, 27, 97) in
  let s28 = wr(s27, 28, 108) in
  let s29 = wr(s28, 29, 117) in
  let s30 = wr(s29, 30, 101) in
  let s31 = wr(s30, 31, 61) in
  let s32 = wr(s31, 32, 61) in
  let s33 = wr(s32, 33, 34) in
  let s34 = wr(s33, 34, 125) in
  s34;
fn load_t6(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 101) in
  let s3 = wr(s2, 3, 118) in
  let s4 = wr(s3, 4, 101) in
  let s5 = wr(s4, 5, 110) in
  let s6 = wr(s5, 6, 116) in
  let s7 = wr(s6, 7, 95) in
  let s8 = wr(s7, 8, 104) in
  let s9 = wr(s8, 9, 97) in
  let s10 = wr(s9, 10, 110) in
  let s11 = wr(s10, 11, 100) in
  let s12 = wr(s11, 12, 108) in
  let s13 = wr(s12, 13, 101) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 115) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 58) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 91) in
  let s20 = wr(s19, 20, 34) in
  let s21 = wr(s20, 21, 117) in
  let s22 = wr(s21, 22, 115) in
  let s23 = wr(s22, 23, 101) in
  let s24 = wr(s23, 24, 114) in
  let s25 = wr(s24, 25, 58) in
  let s26 = wr(s25, 26, 100) in
  let s27 = wr(s26, 27, 101) in
  let s28 = wr(s27, 28, 112) in
  let s29 = wr(s28, 29, 108) in
  let s30 = wr(s29, 30, 111) in
  let s31 = wr(s30, 31, 121) in
  let s32 = wr(s31, 32, 61) in
  let s33 = wr(s32, 33, 47) in
  let s34 = wr(s33, 34, 117) in
  let s35 = wr(s34, 35, 115) in
  let s36 = wr(s35, 36, 114) in
  let s37 = wr(s36, 37, 47) in
  let s38 = wr(s37, 38, 98) in
  let s39 = wr(s38, 39, 105) in
  let s40 = wr(s39, 40, 110) in
  let s41 = wr(s40, 41, 47) in
  let s42 = wr(s41, 42, 100) in
  let s43 = wr(s42, 43, 101) in
  let s44 = wr(s43, 44, 112) in
  let s45 = wr(s44, 45, 108) in
  let s46 = wr(s45, 46, 111) in
  let s47 = wr(s46, 47, 121) in
  let s48 = wr(s47, 48, 46) in
  let s49 = wr(s48, 49, 115) in
  let s50 = wr(s49, 50, 104) in
  let s51 = wr(s50, 51, 34) in
  let s52 = wr(s51, 52, 93) in
  let s53 = wr(s52, 53, 125) in
  s53;
fn load_t7(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 101) in
  let s3 = wr(s2, 3, 118) in
  let s4 = wr(s3, 4, 101) in
  let s5 = wr(s4, 5, 110) in
  let s6 = wr(s5, 6, 116) in
  let s7 = wr(s6, 7, 95) in
  let s8 = wr(s7, 8, 104) in
  let s9 = wr(s8, 9, 97) in
  let s10 = wr(s9, 10, 110) in
  let s11 = wr(s10, 11, 100) in
  let s12 = wr(s11, 12, 108) in
  let s13 = wr(s12, 13, 101) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 115) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 58) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 91) in
  let s20 = wr(s19, 20, 93) in
  let s21 = wr(s20, 21, 125) in
  s21;
fn load_t8(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 116) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 103) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 34) in
  let s7 = wr(s6, 7, 58) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 123) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 114) in
  let s12 = wr(s11, 12, 111) in
  let s13 = wr(s12, 13, 108) in
  let s14 = wr(s13, 14, 101) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 58) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 119) in
  let s20 = wr(s19, 20, 101) in
  let s21 = wr(s20, 21, 98) in
  let s22 = wr(s21, 22, 34) in
  let s23 = wr(s22, 23, 44) in
  let s24 = wr(s23, 24, 32) in
  let s25 = wr(s24, 25, 34) in
  let s26 = wr(s25, 26, 100) in
  let s27 = wr(s26, 27, 99) in
  let s28 = wr(s27, 28, 34) in
  let s29 = wr(s28, 29, 58) in
  let s30 = wr(s29, 30, 32) in
  let s31 = wr(s30, 31, 34) in
  let s32 = wr(s31, 32, 115) in
  let s33 = wr(s32, 33, 112) in
  let s34 = wr(s33, 34, 98) in
  let s35 = wr(s34, 35, 49) in
  let s36 = wr(s35, 36, 34) in
  let s37 = wr(s36, 37, 125) in
  let s38 = wr(s37, 38, 125) in
  s38;
fn load_t9(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 116) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 103) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 34) in
  let s7 = wr(s6, 7, 58) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 123) in
  let s10 = wr(s9, 10, 125) in
  let s11 = wr(s10, 11, 125) in
  s11;
fn load_t10(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 108) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 103) in
  let s5 = wr(s4, 5, 95) in
  let s6 = wr(s5, 6, 108) in
  let s7 = wr(s6, 7, 101) in
  let s8 = wr(s7, 8, 118) in
  let s9 = wr(s8, 9, 101) in
  let s10 = wr(s9, 10, 108) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 73) in
  let s16 = wr(s15, 16, 78) in
  let s17 = wr(s16, 17, 70) in
  let s18 = wr(s17, 18, 79) in
  let s19 = wr(s18, 19, 34) in
  let s20 = wr(s19, 20, 125) in
  s20;
fn load_t11(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 112) in
  let s3 = wr(s2, 3, 114) in
  let s4 = wr(s3, 4, 111) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 111) in
  let s7 = wr(s6, 7, 99) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 108) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 58) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 53) in
  let s14 = wr(s13, 14, 125) in
  s14;
fn load_t12(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 101) in
  let s4 = wr(s3, 4, 116) in
  let s5 = wr(s4, 5, 114) in
  let s6 = wr(s5, 6, 121) in
  let s7 = wr(s6, 7, 95) in
  let s8 = wr(s7, 8, 106) in
  let s9 = wr(s8, 9, 111) in
  let s10 = wr(s9, 10, 105) in
  let s11 = wr(s10, 11, 110) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 58) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 91) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 49) in
  let s18 = wr(s17, 18, 48) in
  let s19 = wr(s18, 19, 46) in
  let s20 = wr(s19, 20, 48) in
  let s21 = wr(s20, 21, 46) in
  let s22 = wr(s21, 22, 48) in
  let s23 = wr(s22, 23, 46) in
  let s24 = wr(s23, 24, 49) in
  let s25 = wr(s24, 25, 34) in
  let s26 = wr(s25, 26, 44) in
  let s27 = wr(s26, 27, 32) in
  let s28 = wr(s27, 28, 34) in
  let s29 = wr(s28, 29, 49) in
  let s30 = wr(s29, 30, 48) in
  let s31 = wr(s30, 31, 46) in
  let s32 = wr(s31, 32, 48) in
  let s33 = wr(s32, 33, 46) in
  let s34 = wr(s33, 34, 48) in
  let s35 = wr(s34, 35, 46) in
  let s36 = wr(s35, 36, 50) in
  let s37 = wr(s36, 37, 34) in
  let s38 = wr(s37, 38, 93) in
  let s39 = wr(s38, 39, 125) in
  s39;
fn load_t13(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 101) in
  let s4 = wr(s3, 4, 116) in
  let s5 = wr(s4, 5, 114) in
  let s6 = wr(s5, 6, 121) in
  let s7 = wr(s6, 7, 95) in
  let s8 = wr(s7, 8, 105) in
  let s9 = wr(s8, 9, 110) in
  let s10 = wr(s9, 10, 116) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 114) in
  let s13 = wr(s12, 13, 118) in
  let s14 = wr(s13, 14, 97) in
  let s15 = wr(s14, 15, 108) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 58) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 34) in
  let s20 = wr(s19, 20, 51) in
  let s21 = wr(s20, 21, 48) in
  let s22 = wr(s21, 22, 115) in
  let s23 = wr(s22, 23, 34) in
  let s24 = wr(s23, 24, 125) in
  s24;
fn load_t14(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 115) in
  let s3 = wr(s2, 3, 110) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 112) in
  let s6 = wr(s5, 6, 115) in
  let s7 = wr(s6, 7, 104) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 116) in
  let s10 = wr(s9, 10, 95) in
  let s11 = wr(s10, 11, 112) in
  let s12 = wr(s11, 12, 97) in
  let s13 = wr(s12, 13, 116) in
  let s14 = wr(s13, 14, 104) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 58) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 47) in
  let s20 = wr(s19, 20, 118) in
  let s21 = wr(s20, 21, 97) in
  let s22 = wr(s21, 22, 114) in
  let s23 = wr(s22, 23, 47) in
  let s24 = wr(s23, 24, 108) in
  let s25 = wr(s24, 25, 105) in
  let s26 = wr(s25, 26, 98) in
  let s27 = wr(s26, 27, 47) in
  let s28 = wr(s27, 28, 115) in
  let s29 = wr(s28, 29, 101) in
  let s30 = wr(s29, 30, 114) in
  let s31 = wr(s30, 31, 102) in
  let s32 = wr(s31, 32, 47) in
  let s33 = wr(s32, 33, 115) in
  let s34 = wr(s33, 34, 110) in
  let s35 = wr(s34, 35, 97) in
  let s36 = wr(s35, 36, 112) in
  let s37 = wr(s36, 37, 115) in
  let s38 = wr(s37, 38, 104) in
  let s39 = wr(s38, 39, 111) in
  let s40 = wr(s39, 40, 116) in
  let s41 = wr(s40, 41, 34) in
  let s42 = wr(s41, 42, 125) in
  s42;
fn load_t15(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 101) in
  let s4 = wr(s3, 4, 106) in
  let s5 = wr(s4, 5, 111) in
  let s6 = wr(s5, 6, 105) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 95) in
  let s9 = wr(s8, 9, 97) in
  let s10 = wr(s9, 10, 102) in
  let s11 = wr(s10, 11, 116) in
  let s12 = wr(s11, 12, 101) in
  let s13 = wr(s12, 13, 114) in
  let s14 = wr(s13, 14, 95) in
  let s15 = wr(s14, 15, 108) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 97) in
  let s18 = wr(s17, 18, 118) in
  let s19 = wr(s18, 19, 101) in
  let s20 = wr(s19, 20, 34) in
  let s21 = wr(s20, 21, 58) in
  let s22 = wr(s21, 22, 32) in
  let s23 = wr(s22, 23, 116) in
  let s24 = wr(s23, 24, 114) in
  let s25 = wr(s24, 25, 117) in
  let s26 = wr(s25, 26, 101) in
  let s27 = wr(s26, 27, 125) in
  s27;
fn load_t16(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 108) in
  let s3 = wr(s2, 3, 101) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 118) in
  let s6 = wr(s5, 6, 101) in
  let s7 = wr(s6, 7, 95) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 110) in
  let s10 = wr(s9, 10, 95) in
  let s11 = wr(s10, 11, 116) in
  let s12 = wr(s11, 12, 101) in
  let s13 = wr(s12, 13, 114) in
  let s14 = wr(s13, 14, 109) in
  let s15 = wr(s14, 15, 105) in
  let s16 = wr(s15, 16, 110) in
  let s17 = wr(s16, 17, 97) in
  let s18 = wr(s17, 18, 116) in
  let s19 = wr(s18, 19, 101) in
  let s20 = wr(s19, 20, 34) in
  let s21 = wr(s20, 21, 58) in
  let s22 = wr(s21, 22, 32) in
  let s23 = wr(s22, 23, 102) in
  let s24 = wr(s23, 24, 97) in
  let s25 = wr(s24, 25, 108) in
  let s26 = wr(s25, 26, 115) in
  let s27 = wr(s26, 27, 101) in
  let s28 = wr(s27, 28, 125) in
  s28;
fn load_t17(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 13) in
  let s2 = wr(s1, 2, 10) in
  let s3 = wr(s2, 3, 32) in
  let s4 = wr(s3, 4, 32) in
  let s5 = wr(s4, 5, 34) in
  let s6 = wr(s5, 6, 110) in
  let s7 = wr(s6, 7, 111) in
  let s8 = wr(s7, 8, 100) in
  let s9 = wr(s8, 9, 101) in
  let s10 = wr(s9, 10, 95) in
  let s11 = wr(s10, 11, 110) in
  let s12 = wr(s11, 12, 97) in
  let s13 = wr(s12, 13, 109) in
  let s14 = wr(s13, 14, 101) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 58) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 110) in
  let s20 = wr(s19, 20, 49) in
  let s21 = wr(s20, 21, 34) in
  let s22 = wr(s21, 22, 44) in
  let s23 = wr(s22, 23, 13) in
  let s24 = wr(s23, 24, 10) in
  let s25 = wr(s24, 25, 32) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 34) in
  let s28 = wr(s27, 28, 112) in
  let s29 = wr(s28, 29, 114) in
  let s30 = wr(s29, 30, 111) in
  let s31 = wr(s30, 31, 116) in
  let s32 = wr(s31, 32, 111) in
  let s33 = wr(s32, 33, 99) in
  let s34 = wr(s33, 34, 111) in
  let s35 = wr(s34, 35, 108) in
  let s36 = wr(s35, 36, 34) in
  let s37 = wr(s36, 37, 58) in
  let s38 = wr(s37, 38, 32) in
  let s39 = wr(s38, 39, 52) in
  let s40 = wr(s39, 40, 13) in
  let s41 = wr(s40, 41, 10) in
  let s42 = wr(s41, 42, 125) in
  let s43 = wr(s42, 43, 13) in
  let s44 = wr(s43, 44, 10) in
  s44;
fn load_t18(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 97) in
  let s16 = wr(s15, 16, 92) in
  let s17 = wr(s16, 17, 34) in
  let s18 = wr(s17, 18, 98) in
  let s19 = wr(s18, 19, 92) in
  let s20 = wr(s19, 20, 92) in
  let s21 = wr(s20, 21, 99) in
  let s22 = wr(s21, 22, 92) in
  let s23 = wr(s22, 23, 47) in
  let s24 = wr(s23, 24, 100) in
  let s25 = wr(s24, 25, 92) in
  let s26 = wr(s25, 26, 110) in
  let s27 = wr(s26, 27, 92) in
  let s28 = wr(s27, 28, 117) in
  let s29 = wr(s28, 29, 48) in
  let s30 = wr(s29, 30, 48) in
  let s31 = wr(s30, 31, 52) in
  let s32 = wr(s31, 32, 49) in
  let s33 = wr(s32, 33, 34) in
  let s34 = wr(s33, 34, 125) in
  s34;
fn load_t19(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 115) in
  let s15 = wr(s14, 15, 49) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 44) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 98) in
  let s20 = wr(s19, 20, 105) in
  let s21 = wr(s20, 21, 110) in
  let s22 = wr(s21, 22, 100) in
  let s23 = wr(s22, 23, 34) in
  let s24 = wr(s23, 24, 58) in
  let s25 = wr(s24, 25, 34) in
  let s26 = wr(s25, 26, 48) in
  let s27 = wr(s26, 27, 46) in
  let s28 = wr(s27, 28, 48) in
  let s29 = wr(s28, 29, 46) in
  let s30 = wr(s29, 30, 48) in
  let s31 = wr(s30, 31, 46) in
  let s32 = wr(s31, 32, 48) in
  let s33 = wr(s32, 33, 58) in
  let s34 = wr(s33, 34, 55) in
  let s35 = wr(s34, 35, 57) in
  let s36 = wr(s35, 36, 52) in
  let s37 = wr(s36, 37, 54) in
  let s38 = wr(s37, 38, 34) in
  let s39 = wr(s38, 39, 44) in
  let s40 = wr(s39, 40, 34) in
  let s41 = wr(s40, 41, 97) in
  let s42 = wr(s41, 42, 100) in
  let s43 = wr(s42, 43, 118) in
  let s44 = wr(s43, 44, 101) in
  let s45 = wr(s44, 45, 114) in
  let s46 = wr(s45, 46, 116) in
  let s47 = wr(s46, 47, 105) in
  let s48 = wr(s47, 48, 115) in
  let s49 = wr(s48, 49, 101) in
  let s50 = wr(s49, 50, 34) in
  let s51 = wr(s50, 51, 58) in
  let s52 = wr(s51, 52, 34) in
  let s53 = wr(s52, 53, 49) in
  let s54 = wr(s53, 54, 46) in
  let s55 = wr(s54, 55, 50) in
  let s56 = wr(s55, 56, 46) in
  let s57 = wr(s56, 57, 51) in
  let s58 = wr(s57, 58, 46) in
  let s59 = wr(s58, 59, 52) in
  let s60 = wr(s59, 60, 58) in
  let s61 = wr(s60, 61, 55) in
  let s62 = wr(s61, 62, 57) in
  let s63 = wr(s62, 63, 52) in
  let s64 = wr(s63, 64, 54) in
  let s65 = wr(s64, 65, 34) in
  let s66 = wr(s65, 66, 44) in
  let s67 = wr(s66, 67, 34) in
  let s68 = wr(s67, 68, 114) in
  let s69 = wr(s68, 69, 112) in
  let s70 = wr(s69, 70, 99) in
  let s71 = wr(s70, 71, 95) in
  let s72 = wr(s71, 72, 97) in
  let s73 = wr(s72, 73, 100) in
  let s74 = wr(s73, 74, 100) in
  let s75 = wr(s74, 75, 114) in
  let s76 = wr(s75, 76, 34) in
  let s77 = wr(s76, 77, 58) in
  let s78 = wr(s77, 78, 34) in
  let s79 = wr(s78, 79, 49) in
  let s80 = wr(s79, 80, 50) in
  let s81 = wr(s80, 81, 55) in
  let s82 = wr(s81, 82, 46) in
  let s83 = wr(s82, 83, 48) in
  let s84 = wr(s83, 84, 46) in
  let s85 = wr(s84, 85, 48) in
  let s86 = wr(s85, 86, 46) in
  let s87 = wr(s86, 87, 49) in
  let s88 = wr(s87, 88, 58) in
  let s89 = wr(s88, 89, 55) in
  let s90 = wr(s89, 90, 51) in
  let s91 = wr(s90, 91, 55) in
  let s92 = wr(s91, 92, 51) in
  let s93 = wr(s92, 93, 34) in
  let s94 = wr(s93, 94, 44) in
  let s95 = wr(s94, 95, 34) in
  let s96 = wr(s95, 96, 101) in
  let s97 = wr(s96, 97, 110) in
  let s98 = wr(s97, 98, 99) in
  let s99 = wr(s98, 99, 114) in
  let s100 = wr(s99, 100, 121) in
  let s101 = wr(s100, 101, 112) in
  let s102 = wr(s101, 102, 116) in
  let s103 = wr(s102, 103, 95) in
  let s104 = wr(s103, 104, 107) in
  let s105 = wr(s104, 105, 101) in
  let s106 = wr(s105, 106, 121) in
  let s107 = wr(s106, 107, 34) in
  let s108 = wr(s107, 108, 58) in
  let s109 = wr(s108, 109, 34) in
  let s110 = wr(s109, 110, 97) in
  let s111 = wr(s110, 111, 98) in
  let s112 = wr(s111, 112, 99) in
  let s113 = wr(s112, 113, 61) in
  let s114 = wr(s113, 114, 61) in
  let s115 = wr(s114, 115, 34) in
  let s116 = wr(s115, 116, 44) in
  let s117 = wr(s116, 117, 34) in
  let s118 = wr(s117, 118, 101) in
  let s119 = wr(s118, 119, 118) in
  let s120 = wr(s119, 120, 101) in
  let s121 = wr(s120, 121, 110) in
  let s122 = wr(s121, 122, 116) in
  let s123 = wr(s122, 123, 95) in
  let s124 = wr(s123, 124, 104) in
  let s125 = wr(s124, 125, 97) in
  let s126 = wr(s125, 126, 110) in
  let s127 = wr(s126, 127, 100) in
  let s128 = wr(s127, 128, 108) in
  let s129 = wr(s128, 129, 101) in
  let s130 = wr(s129, 130, 114) in
  let s131 = wr(s130, 131, 115) in
  let s132 = wr(s131, 132, 34) in
  let s133 = wr(s132, 133, 58) in
  let s134 = wr(s133, 134, 91) in
  let s135 = wr(s134, 135, 34) in
  let s136 = wr(s135, 136, 109) in
  let s137 = wr(s136, 137, 101) in
  let s138 = wr(s137, 138, 109) in
  let s139 = wr(s138, 139, 98) in
  let s140 = wr(s139, 140, 101) in
  let s141 = wr(s140, 141, 114) in
  let s142 = wr(s141, 142, 45) in
  let s143 = wr(s142, 143, 106) in
  let s144 = wr(s143, 144, 111) in
  let s145 = wr(s144, 145, 105) in
  let s146 = wr(s145, 146, 110) in
  let s147 = wr(s146, 147, 61) in
  let s148 = wr(s147, 148, 47) in
  let s149 = wr(s148, 149, 98) in
  let s150 = wr(s149, 150, 105) in
  let s151 = wr(s150, 151, 110) in
  let s152 = wr(s151, 152, 47) in
  let s153 = wr(s152, 153, 116) in
  let s154 = wr(s153, 154, 114) in
  let s155 = wr(s154, 155, 117) in
  let s156 = wr(s155, 156, 101) in
  let s157 = wr(s156, 157, 34) in
  let s158 = wr(s157, 158, 93) in
  let s159 = wr(s158, 159, 44) in
  let s160 = wr(s159, 160, 34) in
  let s161 = wr(s160, 161, 116) in
  let s162 = wr(s161, 162, 97) in
  let s163 = wr(s162, 163, 103) in
  let s164 = wr(s163, 164, 115) in
  let s165 = wr(s164, 165, 34) in
  let s166 = wr(s165, 166, 58) in
  let s167 = wr(s166, 167, 123) in
  let s168 = wr(s167, 168, 34) in
  let s169 = wr(s168, 169, 101) in
  let s170 = wr(s169, 170, 110) in
  let s171 = wr(s170, 171, 118) in
  let s172 = wr(s171, 172, 34) in
  let s173 = wr(s172, 173, 58) in
  let s174 = wr(s173, 174, 34) in
  let s175 = wr(s174, 175, 112) in
  let s176 = wr(s175, 176, 114) in
  let s177 = wr(s176, 177, 111) in
  let s178 = wr(s177, 178, 100) in
  let s179 = wr(s178, 179, 34) in
  let s180 = wr(s179, 180, 125) in
  let s181 = wr(s180, 181, 44) in
  let s182 = wr(s181, 182, 34) in
  let s183 = wr(s182, 183, 108) in
  let s184 = wr(s183, 184, 111) in
  let s185 = wr(s184, 185, 103) in
  let s186 = wr(s185, 186, 95) in
  let s187 = wr(s186, 187, 108) in
  let s188 = wr(s187, 188, 101) in
  let s189 = wr(s188, 189, 118) in
  let s190 = wr(s189, 190, 101) in
  let s191 = wr(s190, 191, 108) in
  let s192 = wr(s191, 192, 34) in
  let s193 = wr(s192, 193, 58) in
  let s194 = wr(s193, 194, 34) in
  let s195 = wr(s194, 195, 119) in
  let s196 = wr(s195, 196, 97) in
  let s197 = wr(s196, 197, 114) in
  let s198 = wr(s197, 198, 110) in
  let s199 = wr(s198, 199, 34) in
  let s200 = wr(s199, 200, 44) in
  let s201 = wr(s200, 201, 34) in
  let s202 = wr(s201, 202, 112) in
  let s203 = wr(s202, 203, 114) in
  let s204 = wr(s203, 204, 111) in
  let s205 = wr(s204, 205, 116) in
  let s206 = wr(s205, 206, 111) in
  let s207 = wr(s206, 207, 99) in
  let s208 = wr(s207, 208, 111) in
  let s209 = wr(s208, 209, 108) in
  let s210 = wr(s209, 210, 34) in
  let s211 = wr(s210, 211, 58) in
  let s212 = wr(s211, 212, 53) in
  let s213 = wr(s212, 213, 44) in
  let s214 = wr(s213, 214, 34) in
  let s215 = wr(s214, 215, 114) in
  let s216 = wr(s215, 216, 101) in
  let s217 = wr(s216, 217, 116) in
  let s218 = wr(s217, 218, 114) in
  let s219 = wr(s218, 219, 121) in
  let s220 = wr(s219, 220, 95) in
  let s221 = wr(s220, 221, 106) in
  let s222 = wr(s221, 222, 111) in
  let s223 = wr(s222, 223, 105) in
  let s224 = wr(s223, 224, 110) in
  let s225 = wr(s224, 225, 34) in
  let s226 = wr(s225, 226, 58) in
  let s227 = wr(s226, 227, 91) in
  let s228 = wr(s227, 228, 34) in
  let s229 = wr(s228, 229, 49) in
  let s230 = wr(s229, 230, 48) in
  let s231 = wr(s230, 231, 46) in
  let s232 = wr(s231, 232, 48) in
  let s233 = wr(s232, 233, 46) in
  let s234 = wr(s233, 234, 48) in
  let s235 = wr(s234, 235, 46) in
  let s236 = wr(s235, 236, 49) in
  let s237 = wr(s236, 237, 34) in
  let s238 = wr(s237, 238, 93) in
  let s239 = wr(s238, 239, 44) in
  let s240 = wr(s239, 240, 34) in
  let s241 = wr(s240, 241, 114) in
  let s242 = wr(s241, 242, 101) in
  let s243 = wr(s242, 243, 116) in
  let s244 = wr(s243, 244, 114) in
  let s245 = wr(s244, 245, 121) in
  let s246 = wr(s245, 246, 95) in
  let s247 = wr(s246, 247, 105) in
  let s248 = wr(s247, 248, 110) in
  let s249 = wr(s248, 249, 116) in
  let s250 = wr(s249, 250, 101) in
  let s251 = wr(s250, 251, 114) in
  let s252 = wr(s251, 252, 118) in
  let s253 = wr(s252, 253, 97) in
  let s254 = wr(s253, 254, 108) in
  let s255 = wr(s254, 255, 34) in
  let s256 = wr(s255, 256, 58) in
  let s257 = wr(s256, 257, 34) in
  let s258 = wr(s257, 258, 49) in
  let s259 = wr(s258, 259, 53) in
  let s260 = wr(s259, 260, 115) in
  let s261 = wr(s260, 261, 34) in
  let s262 = wr(s261, 262, 44) in
  let s263 = wr(s262, 263, 34) in
  let s264 = wr(s263, 264, 115) in
  let s265 = wr(s264, 265, 110) in
  let s266 = wr(s265, 266, 97) in
  let s267 = wr(s266, 267, 112) in
  let s268 = wr(s267, 268, 115) in
  let s269 = wr(s268, 269, 104) in
  let s270 = wr(s269, 270, 111) in
  let s271 = wr(s270, 271, 116) in
  let s272 = wr(s271, 272, 95) in
  let s273 = wr(s272, 273, 112) in
  let s274 = wr(s273, 274, 97) in
  let s275 = wr(s274, 275, 116) in
  let s276 = wr(s275, 276, 104) in
  let s277 = wr(s276, 277, 34) in
  let s278 = wr(s277, 278, 58) in
  let s279 = wr(s278, 279, 34) in
  let s280 = wr(s279, 280, 47) in
  let s281 = wr(s280, 281, 116) in
  let s282 = wr(s281, 282, 109) in
  let s283 = wr(s282, 283, 112) in
  let s284 = wr(s283, 284, 47) in
  let s285 = wr(s284, 285, 115) in
  let s286 = wr(s285, 286, 110) in
  let s287 = wr(s286, 287, 97) in
  let s288 = wr(s287, 288, 112) in
  let s289 = wr(s288, 289, 34) in
  let s290 = wr(s289, 290, 44) in
  let s291 = wr(s290, 291, 34) in
  let s292 = wr(s291, 292, 114) in
  let s293 = wr(s292, 293, 101) in
  let s294 = wr(s293, 294, 106) in
  let s295 = wr(s294, 295, 111) in
  let s296 = wr(s295, 296, 105) in
  let s297 = wr(s296, 297, 110) in
  let s298 = wr(s297, 298, 95) in
  let s299 = wr(s298, 299, 97) in
  let s300 = wr(s299, 300, 102) in
  let s301 = wr(s300, 301, 116) in
  let s302 = wr(s301, 302, 101) in
  let s303 = wr(s302, 303, 114) in
  let s304 = wr(s303, 304, 95) in
  let s305 = wr(s304, 305, 108) in
  let s306 = wr(s305, 306, 101) in
  let s307 = wr(s306, 307, 97) in
  let s308 = wr(s307, 308, 118) in
  let s309 = wr(s308, 309, 101) in
  let s310 = wr(s309, 310, 34) in
  let s311 = wr(s310, 311, 58) in
  let s312 = wr(s311, 312, 116) in
  let s313 = wr(s312, 313, 114) in
  let s314 = wr(s313, 314, 117) in
  let s315 = wr(s314, 315, 101) in
  let s316 = wr(s315, 316, 44) in
  let s317 = wr(s316, 317, 34) in
  let s318 = wr(s317, 318, 108) in
  let s319 = wr(s318, 319, 101) in
  let s320 = wr(s319, 320, 97) in
  let s321 = wr(s320, 321, 118) in
  let s322 = wr(s321, 322, 101) in
  let s323 = wr(s322, 323, 95) in
  let s324 = wr(s323, 324, 111) in
  let s325 = wr(s324, 325, 110) in
  let s326 = wr(s325, 326, 95) in
  let s327 = wr(s326, 327, 116) in
  let s328 = wr(s327, 328, 101) in
  let s329 = wr(s328, 329, 114) in
  let s330 = wr(s329, 330, 109) in
  let s331 = wr(s330, 331, 105) in
  let s332 = wr(s331, 332, 110) in
  let s333 = wr(s332, 333, 97) in
  let s334 = wr(s333, 334, 116) in
  let s335 = wr(s334, 335, 101) in
  let s336 = wr(s335, 336, 34) in
  let s337 = wr(s336, 337, 58) in
  let s338 = wr(s337, 338, 102) in
  let s339 = wr(s338, 339, 97) in
  let s340 = wr(s339, 340, 108) in
  let s341 = wr(s340, 341, 115) in
  let s342 = wr(s341, 342, 101) in
  let s343 = wr(s342, 343, 125) in
  s343;
fn load_t20(s:ints) -> ints =
  s;
fn load_t21(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 93) in
  s1;
fn load_t22(s:ints) -> ints =
  let s0 = wr(s, 0, 34) in
  let s1 = wr(s0, 1, 104) in
  let s2 = wr(s1, 2, 101) in
  let s3 = wr(s2, 3, 108) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 111) in
  let s6 = wr(s5, 6, 34) in
  s6;
fn load_t23(s:ints) -> ints =
  let s0 = wr(s, 0, 52) in
  let s1 = wr(s0, 1, 50) in
  s1;
fn load_t24(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 97) in
  let s16 = wr(s15, 16, 34) in
  s16;
fn load_t25(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 97) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 125) in
  let s18 = wr(s17, 18, 125) in
  s18;
fn load_t26(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 125) in
  let s2 = wr(s1, 2, 32) in
  let s3 = wr(s2, 3, 120) in
  let s4 = wr(s3, 4, 121) in
  let s5 = wr(s4, 5, 122) in
  s5;
fn load_t27(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 117) in
  let s3 = wr(s2, 3, 110) in
  let s4 = wr(s3, 4, 107) in
  let s5 = wr(s4, 5, 110) in
  let s6 = wr(s5, 6, 111) in
  let s7 = wr(s6, 7, 119) in
  let s8 = wr(s7, 8, 110) in
  let s9 = wr(s8, 9, 95) in
  let s10 = wr(s9, 10, 107) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 121) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 58) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 120) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 125) in
  s19;
fn load_t28(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 97) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 44) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 34) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 111) in
  let s22 = wr(s21, 22, 100) in
  let s23 = wr(s22, 23, 101) in
  let s24 = wr(s23, 24, 95) in
  let s25 = wr(s24, 25, 110) in
  let s26 = wr(s25, 26, 97) in
  let s27 = wr(s26, 27, 109) in
  let s28 = wr(s27, 28, 101) in
  let s29 = wr(s28, 29, 34) in
  let s30 = wr(s29, 30, 58) in
  let s31 = wr(s30, 31, 32) in
  let s32 = wr(s31, 32, 34) in
  let s33 = wr(s32, 33, 98) in
  let s34 = wr(s33, 34, 34) in
  let s35 = wr(s34, 35, 125) in
  s35;
fn load_t29(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 112) in
  let s3 = wr(s2, 3, 114) in
  let s4 = wr(s3, 4, 111) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 111) in
  let s7 = wr(s6, 7, 99) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 108) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 58) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 51) in
  let s14 = wr(s13, 14, 44) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 112) in
  let s18 = wr(s17, 18, 114) in
  let s19 = wr(s18, 19, 111) in
  let s20 = wr(s19, 20, 116) in
  let s21 = wr(s20, 21, 111) in
  let s22 = wr(s21, 22, 99) in
  let s23 = wr(s22, 23, 111) in
  let s24 = wr(s23, 24, 108) in
  let s25 = wr(s24, 25, 34) in
  let s26 = wr(s25, 26, 58) in
  let s27 = wr(s26, 27, 32) in
  let s28 = wr(s27, 28, 53) in
  let s29 = wr(s28, 29, 125) in
  s29;
fn load_t30(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 97) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 44) in
  let s18 = wr(s17, 18, 125) in
  s18;
fn load_t31(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 101) in
  let s4 = wr(s3, 4, 116) in
  let s5 = wr(s4, 5, 114) in
  let s6 = wr(s5, 6, 121) in
  let s7 = wr(s6, 7, 95) in
  let s8 = wr(s7, 8, 106) in
  let s9 = wr(s8, 9, 111) in
  let s10 = wr(s9, 10, 105) in
  let s11 = wr(s10, 11, 110) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 58) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 91) in
  let s16 = wr(s15, 16, 34) in
  let s17 = wr(s16, 17, 49) in
  let s18 = wr(s17, 18, 48) in
  let s19 = wr(s18, 19, 46) in
  let s20 = wr(s19, 20, 48) in
  let s21 = wr(s20, 21, 46) in
  let s22 = wr(s21, 22, 48) in
  let s23 = wr(s22, 23, 46) in
  let s24 = wr(s23, 24, 49) in
  let s25 = wr(s24, 25, 34) in
  let s26 = wr(s25, 26, 44) in
  let s27 = wr(s26, 27, 93) in
  let s28 = wr(s27, 28, 125) in
  s28;
fn load_t32(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 116) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 103) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 34) in
  let s7 = wr(s6, 7, 58) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 123) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 97) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 58) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 98) in
  let s17 = wr(s16, 17, 34) in
  let s18 = wr(s17, 18, 44) in
  let s19 = wr(s18, 19, 125) in
  let s20 = wr(s19, 20, 125) in
  s20;
fn load_t33(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 98) in
  let s16 = wr(s15, 16, 97) in
  let s17 = wr(s16, 17, 100) in
  let s18 = wr(s17, 18, 1) in
  let s19 = wr(s18, 19, 110) in
  let s20 = wr(s19, 20, 97) in
  let s21 = wr(s20, 21, 109) in
  let s22 = wr(s21, 22, 101) in
  let s23 = wr(s22, 23, 34) in
  let s24 = wr(s23, 24, 125) in
  s24;
fn load_t34(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 7) in
  let s2 = wr(s1, 2, 34) in
  let s3 = wr(s2, 3, 110) in
  let s4 = wr(s3, 4, 111) in
  let s5 = wr(s4, 5, 100) in
  let s6 = wr(s5, 6, 101) in
  let s7 = wr(s6, 7, 95) in
  let s8 = wr(s7, 8, 110) in
  let s9 = wr(s8, 9, 97) in
  let s10 = wr(s9, 10, 109) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 58) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 97) in
  let s17 = wr(s16, 17, 34) in
  let s18 = wr(s17, 18, 125) in
  s18;
fn load_t35(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 97) in
  let s16 = wr(s15, 16, 127) in
  let s17 = wr(s16, 17, 98) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 125) in
  s19;
fn load_t36(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 97) in
  let s16 = wr(s15, 16, 92) in
  let s17 = wr(s16, 17, 113) in
  let s18 = wr(s17, 18, 34) in
  let s19 = wr(s18, 19, 125) in
  s19;
fn load_t37(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 34) in
  let s15 = wr(s14, 15, 92) in
  let s16 = wr(s15, 16, 117) in
  let s17 = wr(s16, 17, 49) in
  let s18 = wr(s17, 18, 50) in
  let s19 = wr(s18, 19, 88) in
  let s20 = wr(s19, 20, 90) in
  let s21 = wr(s20, 21, 34) in
  let s22 = wr(s21, 22, 125) in
  s22;
fn load_t38(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 97) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 125) in
  s16;
fn load_t39(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 112) in
  let s3 = wr(s2, 3, 114) in
  let s4 = wr(s3, 4, 111) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 111) in
  let s7 = wr(s6, 7, 99) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 108) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 58) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 48) in
  let s14 = wr(s13, 14, 53) in
  let s15 = wr(s14, 15, 125) in
  s15;
fn load_t40(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 112) in
  let s3 = wr(s2, 3, 114) in
  let s4 = wr(s3, 4, 111) in
  let s5 = wr(s4, 5, 116) in
  let s6 = wr(s5, 6, 111) in
  let s7 = wr(s6, 7, 99) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 108) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 58) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 34) in
  let s14 = wr(s13, 14, 53) in
  let s15 = wr(s14, 15, 34) in
  let s16 = wr(s15, 16, 125) in
  s16;
fn load_t41(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 114) in
  let s3 = wr(s2, 3, 101) in
  let s4 = wr(s3, 4, 106) in
  let s5 = wr(s4, 5, 111) in
  let s6 = wr(s5, 6, 105) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 95) in
  let s9 = wr(s8, 9, 97) in
  let s10 = wr(s9, 10, 102) in
  let s11 = wr(s10, 11, 116) in
  let s12 = wr(s11, 12, 101) in
  let s13 = wr(s12, 13, 114) in
  let s14 = wr(s13, 14, 95) in
  let s15 = wr(s14, 15, 108) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 97) in
  let s18 = wr(s17, 18, 118) in
  let s19 = wr(s18, 19, 101) in
  let s20 = wr(s19, 20, 34) in
  let s21 = wr(s20, 21, 58) in
  let s22 = wr(s21, 22, 32) in
  let s23 = wr(s22, 23, 34) in
  let s24 = wr(s23, 24, 116) in
  let s25 = wr(s24, 25, 114) in
  let s26 = wr(s25, 26, 117) in
  let s27 = wr(s26, 27, 101) in
  let s28 = wr(s27, 28, 34) in
  let s29 = wr(s28, 29, 125) in
  s29;
fn load_t42(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 116) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 103) in
  let s5 = wr(s4, 5, 115) in
  let s6 = wr(s5, 6, 34) in
  let s7 = wr(s6, 7, 58) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 91) in
  let s10 = wr(s9, 10, 34) in
  let s11 = wr(s10, 11, 97) in
  let s12 = wr(s11, 12, 34) in
  let s13 = wr(s12, 13, 93) in
  let s14 = wr(s13, 14, 125) in
  s14;
fn load_t43(s:ints) -> ints =
  let s0 = wr(s, 0, 123) in
  let s1 = wr(s0, 1, 34) in
  let s2 = wr(s1, 2, 110) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 100) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 95) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 101) in
  let s11 = wr(s10, 11, 34) in
  let s12 = wr(s11, 12, 58) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 49) in
  let s15 = wr(s14, 15, 50) in
  let s16 = wr(s15, 16, 51) in
  let s17 = wr(s16, 17, 125) in
  s17;

fn test_0(s:ints) -> ints =
  let l0 = load_t0(s) in
  let v0 = verify_buf(l0, 2) in
  record_test(v0, 0, 1);
fn test_1(s:ints) -> ints =
  let l0 = load_t1(s) in
  let v0 = verify_buf(l0, 23) in
  record_test(v0, 1, 1);
fn test_2(s:ints) -> ints =
  let l0 = load_t2(s) in
  let v0 = verify_buf(l0, 24) in
  record_test(v0, 2, 1);
fn test_3(s:ints) -> ints =
  let l0 = load_t3(s) in
  let v0 = verify_buf(l0, 30) in
  record_test(v0, 3, 1);
fn test_4(s:ints) -> ints =
  let l0 = load_t4(s) in
  let v0 = verify_buf(l0, 30) in
  record_test(v0, 4, 1);
fn test_5(s:ints) -> ints =
  let l0 = load_t5(s) in
  let v0 = verify_buf(l0, 35) in
  record_test(v0, 5, 1);
fn test_6(s:ints) -> ints =
  let l0 = load_t6(s) in
  let v0 = verify_buf(l0, 54) in
  record_test(v0, 6, 1);
fn test_7(s:ints) -> ints =
  let l0 = load_t7(s) in
  let v0 = verify_buf(l0, 22) in
  record_test(v0, 7, 1);
fn test_8(s:ints) -> ints =
  let l0 = load_t8(s) in
  let v0 = verify_buf(l0, 39) in
  record_test(v0, 8, 1);
fn test_9(s:ints) -> ints =
  let l0 = load_t9(s) in
  let v0 = verify_buf(l0, 12) in
  record_test(v0, 9, 1);
fn test_10(s:ints) -> ints =
  let l0 = load_t10(s) in
  let v0 = verify_buf(l0, 21) in
  record_test(v0, 10, 1);
fn test_11(s:ints) -> ints =
  let l0 = load_t11(s) in
  let v0 = verify_buf(l0, 15) in
  record_test(v0, 11, 1);
fn test_12(s:ints) -> ints =
  let l0 = load_t12(s) in
  let v0 = verify_buf(l0, 40) in
  record_test(v0, 12, 1);
fn test_13(s:ints) -> ints =
  let l0 = load_t13(s) in
  let v0 = verify_buf(l0, 25) in
  record_test(v0, 13, 1);
fn test_14(s:ints) -> ints =
  let l0 = load_t14(s) in
  let v0 = verify_buf(l0, 43) in
  record_test(v0, 14, 1);
fn test_15(s:ints) -> ints =
  let l0 = load_t15(s) in
  let v0 = verify_buf(l0, 28) in
  record_test(v0, 15, 1);
fn test_16(s:ints) -> ints =
  let l0 = load_t16(s) in
  let v0 = verify_buf(l0, 29) in
  record_test(v0, 16, 1);
fn test_17(s:ints) -> ints =
  let l0 = load_t17(s) in
  let v0 = verify_buf(l0, 45) in
  record_test(v0, 17, 1);
fn test_18(s:ints) -> ints =
  let l0 = load_t18(s) in
  let v0 = verify_buf(l0, 35) in
  record_test(v0, 18, 1);
fn test_19(s:ints) -> ints =
  let l0 = load_t19(s) in
  let v0 = verify_buf(l0, 344) in
  record_test(v0, 19, 1);
fn test_20(s:ints) -> ints =
  let l0 = load_t20(s) in
  let v0 = verify_buf(l0, 0) in
  record_test(v0, 20, 0);
fn test_21(s:ints) -> ints =
  let l0 = load_t21(s) in
  let v0 = verify_buf(l0, 2) in
  record_test(v0, 21, 0);
fn test_22(s:ints) -> ints =
  let l0 = load_t22(s) in
  let v0 = verify_buf(l0, 7) in
  record_test(v0, 22, 0);
fn test_23(s:ints) -> ints =
  let l0 = load_t23(s) in
  let v0 = verify_buf(l0, 2) in
  record_test(v0, 23, 0);
fn test_24(s:ints) -> ints =
  let l0 = load_t24(s) in
  let v0 = verify_buf(l0, 17) in
  record_test(v0, 24, 0);
fn test_25(s:ints) -> ints =
  let l0 = load_t25(s) in
  let v0 = verify_buf(l0, 19) in
  record_test(v0, 25, 0);
fn test_26(s:ints) -> ints =
  let l0 = load_t26(s) in
  let v0 = verify_buf(l0, 6) in
  record_test(v0, 26, 0);
fn test_27(s:ints) -> ints =
  let l0 = load_t27(s) in
  let v0 = verify_buf(l0, 20) in
  record_test(v0, 27, 0);
fn test_28(s:ints) -> ints =
  let l0 = load_t28(s) in
  let v0 = verify_buf(l0, 36) in
  record_test(v0, 28, 0);
fn test_29(s:ints) -> ints =
  let l0 = load_t29(s) in
  let v0 = verify_buf(l0, 30) in
  record_test(v0, 29, 0);
fn test_30(s:ints) -> ints =
  let l0 = load_t30(s) in
  let v0 = verify_buf(l0, 19) in
  record_test(v0, 30, 0);
fn test_31(s:ints) -> ints =
  let l0 = load_t31(s) in
  let v0 = verify_buf(l0, 29) in
  record_test(v0, 31, 0);
fn test_32(s:ints) -> ints =
  let l0 = load_t32(s) in
  let v0 = verify_buf(l0, 21) in
  record_test(v0, 32, 0);
fn test_33(s:ints) -> ints =
  let l0 = load_t33(s) in
  let v0 = verify_buf(l0, 25) in
  record_test(v0, 33, 0);
fn test_34(s:ints) -> ints =
  let l0 = load_t34(s) in
  let v0 = verify_buf(l0, 19) in
  record_test(v0, 34, 0);
fn test_35(s:ints) -> ints =
  let l0 = load_t35(s) in
  let v0 = verify_buf(l0, 20) in
  record_test(v0, 35, 0);
fn test_36(s:ints) -> ints =
  let l0 = load_t36(s) in
  let v0 = verify_buf(l0, 20) in
  record_test(v0, 36, 0);
fn test_37(s:ints) -> ints =
  let l0 = load_t37(s) in
  let v0 = verify_buf(l0, 23) in
  record_test(v0, 37, 0);
fn test_38(s:ints) -> ints =
  let l0 = load_t38(s) in
  let v0 = verify_buf(l0, 17) in
  record_test(v0, 38, 0);
fn test_39(s:ints) -> ints =
  let l0 = load_t39(s) in
  let v0 = verify_buf(l0, 16) in
  record_test(v0, 39, 0);
fn test_40(s:ints) -> ints =
  let l0 = load_t40(s) in
  let v0 = verify_buf(l0, 17) in
  record_test(v0, 40, 0);
fn test_41(s:ints) -> ints =
  let l0 = load_t41(s) in
  let v0 = verify_buf(l0, 30) in
  record_test(v0, 41, 0);
fn test_42(s:ints) -> ints =
  let l0 = load_t42(s) in
  let v0 = verify_buf(l0, 15) in
  record_test(v0, 42, 0);
fn test_43(s:ints) -> ints =
  let l0 = load_t43(s) in
  let v0 = verify_buf(l0, 18) in
  record_test(v0, 43, 0);

fn run_batch_0(s:ints) -> ints =
  let t0 = test_0(s) in
  let t1 = test_1(t0) in
  let t2 = test_2(t1) in
  let t3 = test_3(t2) in
  let t4 = test_4(t3) in
  let t5 = test_5(t4) in
  let t6 = test_6(t5) in
  let t7 = test_7(t6) in
  let t8 = test_8(t7) in
  let t9 = test_9(t8) in
  test_10(t9);

fn run_batch_1(s:ints) -> ints =
  let t11 = test_11(s) in
  let t12 = test_12(t11) in
  let t13 = test_13(t12) in
  let t14 = test_14(t13) in
  let t15 = test_15(t14) in
  let t16 = test_16(t15) in
  let t17 = test_17(t16) in
  let t18 = test_18(t17) in
  let t19 = test_19(t18) in
  let t20 = test_20(t19) in
  test_21(t20);

fn run_batch_2(s:ints) -> ints =
  let t22 = test_22(s) in
  let t23 = test_23(t22) in
  let t24 = test_24(t23) in
  let t25 = test_25(t24) in
  let t26 = test_26(t25) in
  let t27 = test_27(t26) in
  let t28 = test_28(t27) in
  let t29 = test_29(t28) in
  let t30 = test_30(t29) in
  let t31 = test_31(t30) in
  test_32(t31);

fn run_batch_3(s:ints) -> ints =
  let t33 = test_33(s) in
  let t34 = test_34(t33) in
  let t35 = test_35(t34) in
  let t36 = test_36(t35) in
  let t37 = test_37(t36) in
  let t38 = test_38(t37) in
  let t39 = test_39(t38) in
  let t40 = test_40(t39) in
  let t41 = test_41(t40) in
  let t42 = test_42(t41) in
  test_43(t42);

fn main(s:ints) -> ints =
  let h0 = wr(s, 7936, 0) in
  let h1 = wr(h0, 7937, 0) in
  let h2 = wr(h1, 7938, 44) in
  let h3 = wr(h2, 7939, 999) in
  let h4 = wr(h3, 7940, 1) in
  let h5 = wr(h4, 7941, 1) in
  let h6 = wr(h5, 7942, 1) in
  let h7 = wr(h6, 7943, 1397051974) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  wr(r3, 7936, passed == 44 ? 1 : 0);
