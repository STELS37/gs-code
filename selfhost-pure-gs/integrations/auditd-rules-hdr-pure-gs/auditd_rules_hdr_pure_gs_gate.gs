// Pure-GS zero-libc ELF64 Linux auditd (audit.rules) syntax validator.
// Validates ASCII LF/CRLF lines, blank lines, '#' comments, >=1 valid rule:
//   -D
//   -b <1..1048576>
//   -f <0|1|2>
//   -e <0|1|2>
//   -w <abs_path> -p <perm> [-k <key>]
//   -a <always|never>,<exit|entry|task|user> [-F <k=v> ...] [-S <syscall> ...] [-k <key>]
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]      : input ASCII bytes (up to 512 bytes)
//   s[1024..1079]  : parser state:
//     1024=err, 1025=len, 1026=rule_count, 1027=mode, 1028=rule_kind (0=none,1=w,2=a)
//     1029=saw_cr, 1030=buf_val, 1031=buf_len, 1032=saw_p, 1033=perm_mask, 1034=perm_len
//     1035=saw_k, 1036=key_len, 1037=path_len, 1038=dot_state (0=start,1=dot1,2=dot2,3=other)
//     1039=sub_len, 1040=saw_action, 1041=saw_list, 1042=fkey_len, 1043=fval_len
//     1044=sys_len, 1045=saw_s, 1046=saw_f, 1047=comment_cnt
//     1060..1075=sub-token byte buffer (action/list)
//   s[7936..7943]  : (overall_ok, passed, total=44, last_fail, hdr_ok, fmt_ok, abi_ver, magic)
//   s[7944..7987]  : 44 per-check PASS(1)/FAIL(0) flags
//   MAGIC_HEX      : 0x41554452 ("AUDR") = 1096107090

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  cond != 0 ? w(s, i, v) : s;

fn inc(s:ints, i:int) -> ints = w(s, i, r(s, i) + 1);
fn inc_if(s:ints, cond:int, i:int) -> ints =
  cond != 0 ? inc(s, i) : s;

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_alpha(c:int) -> int = (is_upper(c) != 0 || is_lower(c) != 0) ? 1 : 0;
fn is_key_ch(c:int) -> int = (is_alpha(c) != 0 || is_digit(c) != 0 || c == 95 || c == 45) ? 1 : 0;
fn is_sys_ch(c:int) -> int = (is_alpha(c) != 0 || is_digit(c) != 0 || c == 95 || c == 45 || c == 44) ? 1 : 0;
fn is_print(c:int) -> int = ((c >= 32 && c <= 126) || c == 9) ? 1 : 0;

fn perm_bit(c:int) -> int =
  c == 114 ? 1 :
  c == 119 ? 2 :
  c == 120 ? 4 :
  c == 97  ? 8 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, count:int) -> ints =
  iterate(zero_step, count, s, base);

fn clear_input(s:ints) -> ints = zero_range(s, 0, 512);
fn clear_state(s:ints) -> ints = zero_range(s, 1024, 56);

fn reset_line(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1027, 0), 1028, 0), 1029, 0), 1030, 0),
    1031, 0), 1032, 0), 1033, 0), 1034, 0),
    1035, 0), 1036, 0), 1037, 0), 1038, 0),
    1039, 0), 1040, 0), 1041, 0), 1042, 0);

fn reset_line2(s:ints) -> ints =
  w(w(w(reset_line(s), 1043, 0), 1044, 0), 1045, 0);

fn check_action_buf(s:ints) -> int =
  let n = r(s, 1039) in
  let is_always = (n == 6 && r(s, 1060) == 97 && r(s, 1061) == 108 && r(s, 1062) == 119 &&
                   r(s, 1063) == 97 && r(s, 1064) == 121 && r(s, 1065) == 115) ? 1 : 0 in
  let is_never  = (n == 5 && r(s, 1060) == 110 && r(s, 1061) == 101 && r(s, 1062) == 118 &&
                   r(s, 1063) == 101 && r(s, 1064) == 114) ? 1 : 0 in
  (is_always != 0 || is_never != 0) ? 1 : 0;

fn check_list_buf(s:ints) -> int =
  let n = r(s, 1039) in
  let is_exit  = (n == 4 && r(s, 1060) == 101 && r(s, 1061) == 120 && r(s, 1062) == 105 && r(s, 1063) == 116) ? 1 : 0 in
  let is_entry = (n == 5 && r(s, 1060) == 101 && r(s, 1061) == 110 && r(s, 1062) == 116 && r(s, 1063) == 114 && r(s, 1064) == 121) ? 1 : 0 in
  let is_task  = (n == 4 && r(s, 1060) == 116 && r(s, 1061) == 97  && r(s, 1062) == 115 && r(s, 1063) == 107) ? 1 : 0 in
  let is_user  = (n == 4 && r(s, 1060) == 117 && r(s, 1061) == 115 && r(s, 1062) == 101 && r(s, 1063) == 114) ? 1 : 0 in
  (is_exit != 0 || is_entry != 0 || is_task != 0 || is_user != 0) ? 1 : 0;

fn store_sub(s:ints, c:int) -> ints =
  let n = r(s, 1039) in
  n >= 12 ? set_err(s, 8) :
  w(w(s, 1060 + n, c), 1039, n + 1);

fn finish_path_tok(s:ints) -> ints =
  r(s, 1038) == 2 ? set_err(s, 6) : w(s, 1027, 22);

fn finish_perm_tok(s:ints) -> ints =
  (r(s, 1034) < 1 || r(s, 1034) > 4) ? set_err(s, 7) : w(w(s, 1032, 1), 1027, 22);

fn finish_key_tok(s:ints) -> ints =
  r(s, 1036) < 1 ? set_err(s, 11) :
  w(w(s, 1035, 1), 1027, r(s, 1028) == 1 ? 22 : 32);

fn finish_alist_tok(s:ints) -> ints =
  r(s, 1040) == 0 ? set_err(s, 8) :
  check_list_buf(s) == 0 ? set_err(s, 8) :
  w(w(s, 1041, 1), 1027, 32);

fn finish_filter_tok(s:ints) -> ints =
  r(s, 1043) < 1 ? set_err(s, 9) : w(w(s, 1046, 1), 1027, 32);

fn finish_sys_tok(s:ints) -> ints =
  r(s, 1044) < 1 ? set_err(s, 10) : w(w(s, 1045, 1), 1027, 32);

fn check_buf_range(s:ints) -> ints =
  let v = r(s, 1030) in
  (r(s, 1031) < 1 || v < 1 || v > 1048576) ? set_err(s, 4) : s;

fn finish_line_ok(s:ints) -> ints =
  reset_line2(inc(s, 1026));

fn finish_line_w_end(s:ints) -> ints =
  r(s, 1032) == 0 ? set_err(s, 7) : finish_line_ok(s);

fn finish_line_mode(s:ints, m:int) -> ints =
  (m == 0 || m == 99) ? reset_line2(s) :
  m == 1  ? set_err(s, 3) :
  m == 2  ? finish_line_ok(s) :
  m == 12 ? finish_line_ok(s) :
  m == 11 ? (r(s, 1030) < 1 || r(s, 1030) > 1048576 ? set_err(s, 4) : finish_line_ok(s)) :
  (m == 3 || m == 10) ? set_err(s, 4) :
  (m == 4 || m == 13 || m == 5 || m == 15) ? set_err(s, 5) :
  (m == 6 || m == 20) ? set_err(s, 6) :
  m == 21 ? (r(s, 1038) == 2 ? set_err(s, 6) : set_err(s, 7)) :
  m == 22 ? finish_line_w_end(s) :
  (m == 24 || m == 26) ? set_err(s, 7) :
  m == 27 ? (r(s, 1034) < 1 ? set_err(s, 7) : finish_line_ok(s)) :
  (m == 25 || m == 28) ? set_err(s, 11) :
  m == 29 ? (r(s, 1036) < 1 ? set_err(s, 11) : (r(s, 1028) == 1 ? finish_line_w_end(s) : finish_line_ok(s))) :
  (m == 7 || m == 30 || m == 31) ? set_err(s, 8) :
  m == 32 ? finish_line_ok(s) :
  (m == 34 || m == 36 || m == 37 || m == 38) ? (m == 38 && r(s, 1043) >= 1 ? finish_line_ok(s) : set_err(s, 9)) :
  (m == 35 || m == 39) ? set_err(s, 10) :
  m == 40 ? (r(s, 1044) < 1 ? set_err(s, 10) : finish_line_ok(s)) :
  set_err(s, 3);

fn finish_line_after_tok(s:ints, m:int) -> ints =
  m == 21 ? (r(s, 1038) == 2 ? set_err(s, 6) : set_err(s, 7)) :
  m == 31 ? (r(s, 1040) == 0 || check_list_buf(s) == 0 ? set_err(s, 8) : finish_line_ok(s)) :
  finish_line_mode(s, m);

fn finish_line(s:ints) -> ints =
  r(s, 1024) != 0 ? s : finish_line_after_tok(s, r(s, 1027));

// Rule flag dispatcher after leading '-'
fn handle_top_flag(s:ints, c:int) -> ints =
  c == 68  ? w(s, 1027, 2) :                  // -D
  c == 98  ? w(s, 1027, 3) :                  // -b
  c == 102 ? w(s, 1027, 4) :                  // -f
  c == 101 ? w(s, 1027, 5) :                  // -e
  c == 119 ? w(w(s, 1027, 6), 1028, 1) :      // -w
  c == 97  ? w(w(s, 1027, 7), 1028, 2) :      // -a
  set_err(s, 3);

fn handle_buf_digit(s:ints, c:int) -> ints =
  is_digit(c) == 0 ? set_err(s, 4) :
  let cur = r(s, 1030) in
  let nv = cur * 10 + (c - 48) in
  (nv > 1048576 || r(s, 1031) >= 7) ? set_err(s, 4) :
  w(w(s, 1030, nv), 1031, r(s, 1031) + 1);

fn handle_path_char(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? finish_path_tok(s) :
  c == 47 ? (r(s, 1038) == 2 ? set_err(s, 6) : w(w(s, 1038, 0), 1037, r(s, 1037) + 1)) :
  c == 46 ? w(w(s, 1038, r(s, 1038) == 0 ? 1 : (r(s, 1038) == 1 ? 2 : 3)), 1037, r(s, 1037) + 1) :
  w(w(s, 1038, 3), 1037, r(s, 1037) + 1);

fn handle_perm_char(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? finish_perm_tok(s) :
  let b = perm_bit(c) in
  b == 0 ? set_err(s, 7) :
  let mask = r(s, 1033) in
  ((mask & b) != 0 || r(s, 1034) >= 4) ? set_err(s, 7) :
  w(w(s, 1033, mask + b), 1034, r(s, 1034) + 1);

fn handle_alist_char(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? finish_alist_tok(s) :
  c == 44 ? (r(s, 1040) != 0 ? set_err(s, 8) :
             check_action_buf(s) == 0 ? set_err(s, 8) :
             w(w(s, 1040, 1), 1039, 0)) :
  store_sub(s, c);

fn handle_w_flag(s:ints, c:int) -> ints =
  c == 112 ? (r(s, 1032) != 0 ? set_err(s, 7) : w(w(s, 1027, 24), 1034, 0)) :
  c == 107 ? (r(s, 1035) != 0 ? set_err(s, 11) : w(w(s, 1027, 25), 1036, 0)) :
  set_err(s, 3);

fn handle_a_flag(s:ints, c:int) -> ints =
  c == 70  ? w(w(w(s, 1027, 34), 1042, 0), 1043, 0) :
  c == 83  ? w(w(s, 1027, 35), 1044, 0) :
  c == 107 ? (r(s, 1035) != 0 ? set_err(s, 11) : w(w(s, 1027, 25), 1036, 0)) :
  set_err(s, 3);

fn step_mode_lo(s:ints, m:int, c:int) -> ints =
  m == 0  ? (is_ws(c) != 0 ? s : c == 35 ? inc(w(s, 1027, 99), 1047) : c == 45 ? w(s, 1027, 1) : set_err(s, 3)) :
  m == 1  ? handle_top_flag(s, c) :
  m == 2  ? (is_ws(c) != 0 ? s : set_err(s, 4)) :
  m == 3  ? (is_ws(c) != 0 ? w(s, 1027, 10) : set_err(s, 4)) :
  m == 4  ? (is_ws(c) != 0 ? w(s, 1027, 13) : set_err(s, 5)) :
  m == 5  ? (is_ws(c) != 0 ? w(s, 1027, 15) : set_err(s, 5)) :
  m == 6  ? (is_ws(c) != 0 ? w(s, 1027, 20) : set_err(s, 6)) :
  m == 7  ? (is_ws(c) != 0 ? w(s, 1027, 30) : set_err(s, 8)) :
  m == 10 ? (is_ws(c) != 0 ? s : handle_buf_digit(w(w(w(s, 1027, 11), 1030, 0), 1031, 0), c)) :
  m == 11 ? (is_ws(c) != 0 ? w(check_buf_range(s), 1027, 12) : handle_buf_digit(s, c)) :
  m == 12 ? (is_ws(c) != 0 ? s : set_err(s, 3)) :
  m == 13 ? (is_ws(c) != 0 ? s : (c >= 48 && c <= 50 ? w(s, 1027, 12) : set_err(s, 5))) :
  m == 15 ? (is_ws(c) != 0 ? s : (c >= 48 && c <= 50 ? w(s, 1027, 12) : set_err(s, 5))) :
  s;

fn step_mode_mid(s:ints, m:int, c:int) -> ints =
  m == 20 ? (is_ws(c) != 0 ? s : (c == 47 ? w(w(w(s, 1027, 21), 1037, 1), 1038, 0) : set_err(s, 6))) :
  m == 21 ? handle_path_char(s, c) :
  m == 22 ? (is_ws(c) != 0 ? s : (c == 45 ? w(s, 1027, 23) : set_err(s, 3))) :
  m == 23 ? handle_w_flag(s, c) :
  m == 24 ? (is_ws(c) != 0 ? w(s, 1027, 26) : set_err(s, 7)) :
  m == 25 ? (is_ws(c) != 0 ? w(s, 1027, 28) : set_err(s, 11)) :
  m == 26 ? (is_ws(c) != 0 ? s : handle_perm_char(w(w(w(s, 1027, 27), 1033, 0), 1034, 0), c)) :
  m == 27 ? handle_perm_char(s, c) :
  m == 28 ? (is_ws(c) != 0 ? s : (is_key_ch(c) != 0 ? w(w(s, 1027, 29), 1036, 1) : set_err(s, 11))) :
  m == 29 ? (is_ws(c) != 0 ? finish_key_tok(s) : (is_key_ch(c) != 0 ? inc(s, 1036) : set_err(s, 11))) :
  s;

fn step_mode_hi(s:ints, m:int, c:int) -> ints =
  m == 30 ? (is_ws(c) != 0 ? s : handle_alist_char(w(w(w(s, 1027, 31), 1039, 0), 1040, 0), c)) :
  m == 31 ? handle_alist_char(s, c) :
  m == 32 ? (is_ws(c) != 0 ? s : (c == 45 ? w(s, 1027, 33) : set_err(s, 3))) :
  m == 33 ? handle_a_flag(s, c) :
  m == 34 ? (is_ws(c) != 0 ? w(s, 1027, 36) : set_err(s, 9)) :
  m == 35 ? (is_ws(c) != 0 ? w(s, 1027, 39) : set_err(s, 10)) :
  m == 36 ? (is_ws(c) != 0 ? s : (c == 61 ? set_err(s, 9) : w(w(s, 1027, 37), 1042, 1))) :
  m == 37 ? (is_ws(c) != 0 ? set_err(s, 9) : (c == 61 ? w(w(s, 1027, 38), 1043, 0) : inc(s, 1042))) :
  m == 38 ? (is_ws(c) != 0 ? finish_filter_tok(s) : inc(s, 1043)) :
  m == 39 ? (is_ws(c) != 0 ? s : (is_sys_ch(c) != 0 ? w(w(s, 1027, 40), 1044, 1) : set_err(s, 10))) :
  m == 40 ? (is_ws(c) != 0 ? finish_sys_tok(s) : (is_sys_ch(c) != 0 ? inc(s, 1044) : set_err(s, 10))) :
  s;

fn step_dispatch(s:ints, m:int, c:int) -> ints =
  m == 99 ? s :
  m < 20  ? step_mode_lo(s, m, c) :
  m < 30  ? step_mode_mid(s, m, c) :
  step_mode_hi(s, m, c);

fn scan_step(s:ints, pos:int, len:int) -> ints =
  r(s, 1024) != 0 ? s :
  let c = r(s, pos) in
  (r(s, 1029) != 0 && c != 10) ? set_err(s, 2) :
  c == 13 ? w(s, 1029, 1) :
  c == 10 ? finish_line(s) :
  is_print(c) == 0 ? set_err(s, 2) :
  step_dispatch(s, r(s, 1027), c);

fn after_cr(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1029) != 0) ? set_err(s, 2) : s;

fn after_eof(s:ints) -> ints =
  r(s, 1024) == 0 ? finish_line(s) : s;

fn after_empty(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1026) == 0) ? set_err(s, 1) : s;

fn parse_go(s:ints, len:int) -> ints =
  len <= 0 ? set_err(s, 1) :
  after_empty(after_eof(after_cr(iterate(scan_step, len, s, len))));

fn parse_audit(s:ints, len:int) -> ints =
  parse_go(w(clear_state(s), 1025, len), len);

// --- Test harness helpers ---
fn wr_res(s:ints, idx:int, ok:int) -> ints =
  let f = ok != 0 ? 1 : 0 in
  w_if(inc_if(w(s, 7944 + idx, f), f, 7937), f == 0 ? 1 : 0, 7939, idx);

fn chk_err(s:ints, idx:int, want:int) -> ints =
  wr_res(s, idx, r(s, 1024) == want ? 1 : 0);

fn chk_ok(s:ints, idx:int, want_cnt:int) -> ints =
  wr_res(s, idx, (r(s, 1024) == 0 && r(s, 1026) == want_cnt) ? 1 : 0);

fn p2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn p3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(p2(s, p, a, b), p + 2, c);
fn p4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w(p3(s, p, a, b, c), p + 3, d);
fn p5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints = w(p4(s, p, a, b, c, d), p + 4, e);
fn p6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = w(p5(s, p, a, b, c, d, e), p + 5, f);
fn p7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = w(p6(s, p, a, b, c, d, e, f), p + 6, g);
fn p8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = w(p7(s, p, a, b, c, d, e, f, g), p + 7, h);

// Common writers
// "-w /a -p wa" (11)
fn wr_wa(s:ints, p:int) -> ints =
  p3(p8(s, p, 45, 119, 32, 47, 97, 32, 45, 112), p + 8, 32, 119, 97);

// "-a always,exit" (14)
fn wr_ae(s:ints, p:int) -> ints =
  p6(p8(s, p, 45, 97, 32, 97, 108, 119, 97, 121), p + 8, 115, 44, 101, 120, 105, 116);

// --- Valid tests 0..19 ---
// 0: "-D"
fn t00(s:ints) -> ints = chk_ok(parse_audit(p2(clear_input(s), 0, 45, 68), 2), 0, 1);
// 1: "-D\n"
fn t01(s:ints) -> ints = chk_ok(parse_audit(p3(clear_input(s), 0, 45, 68, 10), 3), 1, 1);
// 2: "-D\r\n"
fn t02(s:ints) -> ints = chk_ok(parse_audit(p4(clear_input(s), 0, 45, 68, 13, 10), 4), 2, 1);
// 3: "# c\n\n-D\n"
fn t03(s:ints) -> ints = chk_ok(parse_audit(p8(clear_input(s), 0, 35, 32, 99, 10, 10, 45, 68, 10), 8), 3, 1);
// 4: "-b 1"
fn t04(s:ints) -> ints = chk_ok(parse_audit(p4(clear_input(s), 0, 45, 98, 32, 49), 4), 4, 1);
// 5: "-b 8192"
fn t05(s:ints) -> ints = chk_ok(parse_audit(p7(clear_input(s), 0, 45, 98, 32, 56, 49, 57, 50), 7), 5, 1);
// 6: "-b 1048576"
fn t06(s:ints) -> ints = chk_ok(parse_audit(p2(p8(clear_input(s), 0, 45, 98, 32, 49, 48, 52, 56, 53), 8, 55, 54), 10), 6, 1);
// 7: "-f 0"
fn t07(s:ints) -> ints = chk_ok(parse_audit(p4(clear_input(s), 0, 45, 102, 32, 48), 4), 7, 1);
// 8: "-f 1"
fn t08(s:ints) -> ints = chk_ok(parse_audit(p4(clear_input(s), 0, 45, 102, 32, 49), 4), 8, 1);
// 9: "-f 2"
fn t09(s:ints) -> ints = chk_ok(parse_audit(p4(clear_input(s), 0, 45, 102, 32, 50), 4), 9, 1);
// 10: "-e 0"
fn t10(s:ints) -> ints = chk_ok(parse_audit(p4(clear_input(s), 0, 45, 101, 32, 48), 4), 10, 1);
// 11: "-e 2"
fn t11(s:ints) -> ints = chk_ok(parse_audit(p4(clear_input(s), 0, 45, 101, 32, 50), 4), 11, 1);
// 12: "-w /a -p wa"
fn t12(s:ints) -> ints = chk_ok(parse_audit(wr_wa(clear_input(s), 0), 11), 12, 1);
// 13: "-w /a -p rwxa -k k_1-a"
fn t13(s:ints) -> ints = chk_ok(parse_audit(p8(p6(p8(clear_input(s), 0, 45, 119, 32, 47, 97, 32, 45, 112), 8, 32, 114, 119, 120, 97, 32), 14, 45, 107, 32, 107, 95, 49, 45, 97), 22), 13, 1);
// 14: "-a always,exit"
fn t14(s:ints) -> ints = chk_ok(parse_audit(wr_ae(clear_input(s), 0), 14), 14, 1);
// 15: "-a never,task"
fn t15(s:ints) -> ints = chk_ok(parse_audit(p5(p8(clear_input(s), 0, 45, 97, 32, 110, 101, 118, 101, 114), 8, 44, 116, 97, 115, 107), 13), 15, 1);
// 16: "-a never,entry"
fn t16(s:ints) -> ints = chk_ok(parse_audit(p6(p8(clear_input(s), 0, 45, 97, 32, 110, 101, 118, 101, 114), 8, 44, 101, 110, 116, 114, 121), 14), 16, 1);
// 17: "-a always,user"
fn t17(s:ints) -> ints = chk_ok(parse_audit(p6(p8(clear_input(s), 0, 45, 97, 32, 97, 108, 119, 97, 121), 8, 115, 44, 117, 115, 101, 114), 14), 17, 1);
// 18: "-a always,exit -F a=1 -S open -k id"
fn t18(s:ints) -> ints = chk_ok(parse_audit(p6(p8(p8(wr_ae(clear_input(s), 0), 14, 32, 45, 70, 32, 97, 61, 49, 32), 22, 45, 83, 32, 111, 112, 101, 110, 32), 30, 45, 107, 32, 105, 100, 10), 36), 18, 1);
// 19: multi-line "-D\n-b 64\n-w /a -p r\n"
fn t19(s:ints) -> ints = chk_ok(parse_audit(p3(p8(p8(clear_input(s), 0, 45, 68, 10, 45, 98, 32, 54, 52), 8, 10, 45, 119, 32, 47, 97, 32, 45), 16, 112, 32, 114), 19), 19, 3);

// --- Invalid tests 20..43 ---
// 20: empty (err=1)
fn t20(s:ints) -> ints = chk_err(parse_audit(clear_input(s), 0), 20, 1);
// 21: comments only "# h\n" (err=1)
fn t21(s:ints) -> ints = chk_err(parse_audit(p4(clear_input(s), 0, 35, 32, 104, 10), 4), 21, 1);
// 22: NUL byte (err=2)
fn t22(s:ints) -> ints = chk_err(parse_audit(p3(clear_input(s), 0, 45, 68, 0), 3), 22, 2);
// 23: bare CR "-D\r" (err=2)
fn t23(s:ints) -> ints = chk_err(parse_audit(p3(clear_input(s), 0, 45, 68, 13), 3), 23, 2);
// 24: DEL byte (err=2)
fn t24(s:ints) -> ints = chk_err(parse_audit(p3(clear_input(s), 0, 45, 68, 127), 3), 24, 2);
// 25: unknown flag "-z" (err=3)
fn t25(s:ints) -> ints = chk_err(parse_audit(p2(clear_input(s), 0, 45, 122), 2), 25, 3);
// 26: bare word "foo" (err=3)
fn t26(s:ints) -> ints = chk_err(parse_audit(p3(clear_input(s), 0, 102, 111, 111), 3), 26, 3);
// 27: "-D x" extra token (err=4)
fn t27(s:ints) -> ints = chk_err(parse_audit(p4(clear_input(s), 0, 45, 68, 32, 120), 4), 27, 4);
// 28: "-b 0" out of range (err=4)
fn t28(s:ints) -> ints = chk_err(parse_audit(p4(clear_input(s), 0, 45, 98, 32, 48), 4), 28, 4);
// 29: "-b 1048577" out of range (err=4)
fn t29(s:ints) -> ints = chk_err(parse_audit(p2(p8(clear_input(s), 0, 45, 98, 32, 49, 48, 52, 56, 53), 8, 55, 55), 10), 29, 4);
// 30: "-b abc" non-digit (err=4)
fn t30(s:ints) -> ints = chk_err(parse_audit(p4(clear_input(s), 0, 45, 98, 32, 97), 4), 30, 4);
// 31: "-f 3" out of range (err=5)
fn t31(s:ints) -> ints = chk_err(parse_audit(p4(clear_input(s), 0, 45, 102, 32, 51), 4), 31, 5);
// 32: "-e 9" out of range (err=5)
fn t32(s:ints) -> ints = chk_err(parse_audit(p4(clear_input(s), 0, 45, 101, 32, 57), 4), 32, 5);
// 33: "-w rel -p r" relative path (err=6)
fn t33(s:ints) -> ints = chk_err(parse_audit(p6(clear_input(s), 0, 45, 119, 32, 114, 101, 108), 6), 33, 6);
// 34: "-w /a/../b -p r" dot-dot in path (err=6)
fn t34(s:ints) -> ints = chk_err(parse_audit(p8(clear_input(s), 0, 45, 119, 32, 47, 97, 47, 46, 46), 8), 34, 6);
// 35: "-w /a" missing -p (err=7)
fn t35(s:ints) -> ints = chk_err(parse_audit(p5(clear_input(s), 0, 45, 119, 32, 47, 97), 5), 35, 7);
// 36: "-w /a -p rr" duplicate perm (err=7)
fn t36(s:ints) -> ints = chk_err(parse_audit(p3(p8(clear_input(s), 0, 45, 119, 32, 47, 97, 32, 45, 112), 8, 32, 114, 114), 11), 36, 7);
// 37: "-w /a -p rz" invalid perm char (err=7)
fn t37(s:ints) -> ints = chk_err(parse_audit(p3(p8(clear_input(s), 0, 45, 119, 32, 47, 97, 32, 45, 112), 8, 32, 114, 122), 11), 37, 7);
// 38: "-a bad,exit" invalid action (err=8)
fn t38(s:ints) -> ints = chk_err(parse_audit(p3(p8(clear_input(s), 0, 45, 97, 32, 98, 97, 100, 44, 101), 8, 120, 105, 116), 11), 38, 8);
// 39: "-a always,bad" invalid list (err=8)
fn t39(s:ints) -> ints = chk_err(parse_audit(p5(p8(clear_input(s), 0, 45, 97, 32, 97, 108, 119, 97, 121), 8, 115, 44, 98, 97, 100), 13), 39, 8);
// 40: "-a always,exit -F noeq" filter missing '=' (err=9)
fn t40(s:ints) -> ints = chk_err(parse_audit(p8(wr_ae(clear_input(s), 0), 14, 32, 45, 70, 32, 110, 111, 101, 113), 22), 40, 9);
// 41: "-a always,exit -F a=" filter empty value (err=9)
fn t41(s:ints) -> ints = chk_err(parse_audit(p6(wr_ae(clear_input(s), 0), 14, 32, 45, 70, 32, 97, 61), 20), 41, 9);
// 42: "-a always,exit -S op!" invalid syscall char (err=10)
fn t42(s:ints) -> ints = chk_err(parse_audit(p7(wr_ae(clear_input(s), 0), 14, 32, 45, 83, 32, 111, 112, 33), 21), 42, 10);
// 43: "-w /a -p r -k bad!" invalid key char (err=11)
fn t43(s:ints) -> ints = chk_err(parse_audit(p8(p2(wr_wa(clear_input(s), 0), 11, 32, 45), 13, 107, 32, 98, 97, 100, 33, 10, 10), 20), 43, 11);

fn run_a(s:ints) -> ints = t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))));
fn run_b(s:ints) -> ints = t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(s)))))))))));
fn run_c(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))));
fn run_d(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s)))))))))));

fn finalize(s:ints) -> ints =
  let overall = r(s, 7937) == 44 ? 1 : 0 in
  w(w(w(w(w(w(s, 7936, overall), 7938, 44), 7940, 1), 7941, 1), 7942, 1), 7943, 1096107090);

fn main(s:ints) -> ints =
  finalize(run_d(run_c(run_b(run_a(w(w(w(s, 7937, 0), 7939, 999), 7936, 0))))));
