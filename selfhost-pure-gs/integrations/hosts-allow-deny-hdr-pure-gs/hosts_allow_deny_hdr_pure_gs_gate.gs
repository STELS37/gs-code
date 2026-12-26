fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_alpha(c:int) -> int = (is_upper(c) == 1 || is_lower(c) == 1) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c >= 127) ? 1 : 0;

fn is_daemon_ch(c:int) -> int =
  (is_alnum(c) == 1 || c == 95 || c == 46 || c == 45 || c == 64 || c == 47 || c == 43 || c == 42) ? 1 : 0;

fn is_host_ch(c:int) -> int = (is_alnum(c) == 1 || c == 46 || c == 45) ? 1 : 0;
fn is_ip_ch(c:int) -> int = (is_digit(c) == 1 || c == 46 || c == 47) ? 1 : 0;

fn tb(s:ints, k:int) -> int = rd(s, 2048 + k);

fn tok_eq3(s:ints, tl:int, a:int, b:int, c:int) -> int =
  (tl == 3 && tb(s, 0) == a && tb(s, 1) == b && tb(s, 2) == c) ? 1 : 0;

fn tok_eq5(s:ints, tl:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (tl == 5 && tb(s, 0) == a && tb(s, 1) == b && tb(s, 2) == c && tb(s, 3) == d && tb(s, 4) == e) ? 1 : 0;

fn tok_eq6(s:ints, tl:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (tl == 6 && tb(s, 0) == a && tb(s, 1) == b && tb(s, 2) == c && tb(s, 3) == d && tb(s, 4) == e && tb(s, 5) == f) ? 1 : 0;

fn tok_eq7(s:ints, tl:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (tl == 7 && tb(s, 0) == a && tb(s, 1) == b && tb(s, 2) == c && tb(s, 3) == d && tb(s, 4) == e && tb(s, 5) == f && tb(s, 6) == g) ? 1 : 0;

fn tok_eq8(s:ints, tl:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  (tl == 8 && tb(s, 0) == a && tb(s, 1) == b && tb(s, 2) == c && tb(s, 3) == d && tb(s, 4) == e && tb(s, 5) == f && tb(s, 6) == g && tb(s, 7) == h) ? 1 : 0;

fn is_tok_except(s:ints, tl:int) -> int = tok_eq6(s, tl, 69, 88, 67, 69, 80, 84);
fn is_tok_all(s:ints, tl:int) -> int = tok_eq3(s, tl, 65, 76, 76);
fn is_tok_local(s:ints, tl:int) -> int = tok_eq5(s, tl, 76, 79, 67, 65, 76);
fn is_tok_known(s:ints, tl:int) -> int = tok_eq5(s, tl, 75, 78, 79, 87, 78);
fn is_tok_unknown(s:ints, tl:int) -> int = tok_eq7(s, tl, 85, 78, 75, 78, 79, 87, 78);
fn is_tok_paranoid(s:ints, tl:int) -> int = tok_eq8(s, tl, 80, 65, 82, 65, 78, 79, 73, 68);

fn is_client_kw(s:ints, tl:int) -> int =
  (is_tok_all(s, tl) == 1 || is_tok_local(s, tl) == 1 || is_tok_known(s, tl) == 1 ||
   is_tok_unknown(s, tl) == 1 || is_tok_paranoid(s, tl) == 1) ? 1 : 0;

fn daemon_scan_cb(s:ints, i:int, tl:int) -> ints =
  i >= tl ? s :
  (is_daemon_ch(tb(s, i)) == 0 ? wr(s, 1050, 0) : s);

fn check_daemon_tok(s:ints, tl:int) -> ints =
  tl <= 0 ? wr(s, 1050, 0) :
  iterate(daemon_scan_cb, tl, wr(s, 1050, 1), tl);

fn ip_scan_cb(s:ints, i:int, tl:int) -> ints =
  i >= tl ? s :
  let c = tb(s, i) in
  let ok = rd(s, 1050) in
  ok == 0 ? s :
  (is_ip_ch(c) == 0 ? wr(s, 1051, 0) :
   (c == 47 ? (rd(s, 1052) >= 0 ? wr(s, 1050, 0) : wr(s, 1052, i)) : s));

fn ipv4_dot(s:ints) -> ints =
  rd(s, 1055) == 0 ? wr(s, 1050, 0) :
  rd(s, 1054) > 255 ? wr(s, 1050, 0) :
  let oct = rd(s, 1053) + 1 in
  let s1 = wr(s, 1053, oct) in
  let s2 = wr(s1, 1054, 0) in
  wr(s2, 1055, 0);

fn ipv4_digit(s:ints, c:int) -> ints =
  let dl = rd(s, 1055) in
  dl >= 3 ? wr(s, 1050, 0) :
  let nv = rd(s, 1054) * 10 + (c - 48) in
  nv > 255 ? wr(s, 1050, 0) :
  let s1 = wr(s, 1054, nv) in
  wr(s1, 1055, dl + 1);

fn ipv4_parse_cb(s:ints, i:int, end:int) -> ints =
  let ok = rd(s, 1050) in
  ok == 0 ? s :
  i >= end ? s :
  let c = tb(s, i) in
  c == 46 ? ipv4_dot(s) :
  is_digit(c) == 0 ? wr(s, 1050, 0) :
  ipv4_digit(s, c);

fn mask_dot(s:ints) -> ints =
  rd(s, 1058) == 0 ? wr(s, 1050, 0) :
  rd(s, 1057) > 255 ? wr(s, 1050, 0) :
  let mo = rd(s, 1059) + 1 in
  let s1 = wr(s, 1059, mo) in
  let s2 = wr(s1, 1057, 0) in
  wr(s2, 1058, 0);

fn mask_digit(s:ints, c:int) -> ints =
  let dl = rd(s, 1058) in
  dl >= 3 ? wr(s, 1050, 0) :
  let nv = rd(s, 1057) * 10 + (c - 48) in
  nv > 255 ? wr(s, 1050, 0) :
  let s1 = wr(s, 1057, nv) in
  wr(s1, 1058, dl + 1);

fn mask_cidr_cb(s:ints, i:int, args:int) -> ints =
  let sp = args / 1000 in
  let tl = args - sp * 1000 in
  let idx = sp + 1 + i in
  let ok = rd(s, 1050) in
  ok == 0 ? s :
  idx >= tl ? s :
  let c = tb(s, idx) in
  c == 46 ? mask_dot(s) :
  is_digit(c) == 0 ? wr(s, 1050, 0) :
  mask_digit(s, c);

fn host_scan_cb(s:ints, i:int, tl:int) -> ints =
  i >= tl ? s :
  let ok = rd(s, 1050) in
  ok == 0 ? s :
  let c = tb(s, i) in
  let prev = rd(s, 1051) in
  is_host_ch(c) == 0 ? wr(s, 1050, 0) :
  (c == 46 && prev == 46) ? wr(s, 1050, 0) :
  (c == 45 && (i == 0 || i == tl - 1 || prev == 46)) ? wr(s, 1050, 0) :
  (c == 46 && prev == 45) ? wr(s, 1050, 0) :
  wr(s, 1051, c);

fn check_client_tok_init_ip(s:ints) -> ints =
  let s1 = wr(s, 1050, 1) in
  let s2 = wr(s1, 1051, 1) in
  let s3 = wr(s2, 1052, -1) in
  let s4 = wr(s3, 1053, 0) in
  let s5 = wr(s4, 1054, 0) in
  let s6 = wr(s5, 1055, 0) in
  let s7 = wr(s6, 1057, 0) in
  let s8 = wr(s7, 1058, 0) in
  wr(s8, 1059, 0);

fn finalize_ip_only(s:ints, tl:int, sp:int) -> ints =
  let ok = rd(s, 1050) in
  ok == 0 ? s :
  let ip_end = sp >= 0 ? sp : tl in
  let ends_dot = (ip_end > 0 && tb(s, ip_end - 1) == 46) ? 1 : 0 in
  let oct = rd(s, 1053) in
  let dl = rd(s, 1055) in
  let val = rd(s, 1054) in
  sp >= 0 ?
    ((oct != 3 || dl == 0 || val > 255) ? wr(s, 1050, 0) : s) :
  ends_dot == 1 ?
    ((oct >= 1 && oct <= 3) ? s : wr(s, 1050, 0)) :
    ((oct == 3 && dl > 0 && val <= 255) ? s : wr(s, 1050, 0));

fn finalize_mask_cidr(s:ints, tl:int, sp:int) -> ints =
  sp < 0 ? s :
  let ok = rd(s, 1050) in
  ok == 0 ? s :
  let mlen = tl - sp - 1 in
  mlen <= 0 ? wr(s, 1050, 0) :
  let mo = rd(s, 1059) in
  let md = rd(s, 1058) in
  let mv = rd(s, 1057) in
  mo == 0 ?
    ((md > 0 && mv <= 32) ? s : wr(s, 1050, 0)) :
    ((mo == 3 && md > 0 && mv <= 255) ? s : wr(s, 1050, 0));

fn validate_tok_ip(s:ints, tl:int) -> ints =
  let s1 = check_client_tok_init_ip(s) in
  let s2 = iterate(ip_scan_cb, tl, s1, tl) in
  let sp = rd(s2, 1052) in
  let ip_end = sp >= 0 ? sp : tl in
  let s3 = iterate(ipv4_parse_cb, ip_end, s2, ip_end) in
  let s4 = finalize_ip_only(s3, tl, sp) in
  let mlen = sp >= 0 ? (tl - sp - 1) : 0 in
  let s5 = sp >= 0 ? iterate(mask_cidr_cb, mlen, s4, sp * 1000 + tl) : s4 in
  finalize_mask_cidr(s5, tl, sp);

fn validate_tok_host(s:ints, tl:int) -> ints =
  tl <= 0 ? wr(s, 1050, 0) :
  (tl == 1 && tb(s, 0) == 46) ? wr(s, 1050, 0) :
  tb(s, tl - 1) == 46 ? wr(s, 1050, 0) :
  let s1 = wr(s, 1050, 1) in
  let s2 = wr(s1, 1051, 0) in
  iterate(host_scan_cb, tl, s2, tl);

fn tok_has_slash(s:ints, tl:int) -> ints =
  let s1 = wr(s, 1051, 1) in
  let s2 = wr(s1, 1052, -1) in
  iterate(ip_scan_cb, tl, wr(s2, 1050, 1), tl);

fn check_client_tok(s:ints, tl:int) -> ints =
  tl <= 0 ? wr(s, 1050, 0) :
  is_client_kw(s, tl) == 1 ? wr(s, 1050, 1) :
  let s_chk = tok_has_slash(s, tl) in
  let all_ip = rd(s_chk, 1051) in
  all_ip == 1 ? validate_tok_ip(s_chk, tl) : validate_tok_host(s_chk, tl);

fn fail(s:ints, code:int) -> ints =
  rd(s, 1024) != 0 ? s : wr(s, 1024, code);

fn tok_push(s:ints, c:int) -> ints =
  let tl = rd(s, 1030) in
  tl >= 128 ? fail(s, 11) :
  let s1 = wr(s, 2048 + tl, c) in
  wr(s1, 1030, tl + 1);

fn set_except_pending(s:ints) -> ints =
  let s1 = wr(s, 1033, 1) in
  wr(s1, 1030, 0);

fn commit_daemon_tok(s:ints, dc:int) -> ints =
  let s2 = wr(s, 1031, dc + 1) in
  let s3 = wr(s2, 1033, 0) in
  wr(s3, 1030, 0);

fn flush_daemon_tok(s:ints) -> ints =
  let tl = rd(s, 1030) in
  tl == 0 ? s :
  let exc = is_tok_except(s, tl) in
  let dc = rd(s, 1031) in
  let exp_exc = rd(s, 1033) in
  exc == 1 ?
    ((dc == 0 || exp_exc == 1) ? fail(s, 20) : set_except_pending(s)) :
  let s1 = check_daemon_tok(s, tl) in
  rd(s1, 1050) == 0 ? fail(s1, 21) :
  commit_daemon_tok(s1, dc);

fn commit_client_tok(s:ints, cc:int) -> ints =
  let s2 = wr(s, 1032, cc + 1) in
  let s3 = wr(s2, 1033, 0) in
  wr(s3, 1030, 0);

fn flush_client_tok(s:ints) -> ints =
  let tl = rd(s, 1030) in
  tl == 0 ? s :
  let exc = is_tok_except(s, tl) in
  let cc = rd(s, 1032) in
  let exp_exc = rd(s, 1033) in
  exc == 1 ?
    ((cc == 0 || exp_exc == 1) ? fail(s, 30) : set_except_pending(s)) :
  let s1 = check_client_tok(s, tl) in
  rd(s1, 1050) == 0 ? fail(s1, 31) :
  commit_client_tok(s1, cc);

fn reset_line(s:ints) -> ints =
  let s1 = wr(s, 1028, 0) in
  let s2 = wr(s1, 1030, 0) in
  let s3 = wr(s2, 1031, 0) in
  let s4 = wr(s3, 1032, 0) in
  let s5 = wr(s4, 1033, 0) in
  let s6 = wr(s5, 1034, 0) in
  let s7 = wr(s6, 1035, 0) in
  wr(s7, 1037, 0);

fn finish_line(s:ints) -> ints =
  let mode = rd(s, 1028) in
  let s1 = mode == 1 ? flush_daemon_tok(s) :
                mode == 3 ? flush_client_tok(s) : s in
  rd(s1, 1024) != 0 ? s1 :
  let m2 = rd(s1, 1028) in
  (m2 == 0 || m2 == 7) ? reset_line(s1) :
  let col = rd(s1, 1034) in
  let dc = rd(s1, 1031) in
  let cc = rd(s1, 1032) in
  let exp_exc = rd(s1, 1033) in
  let oc = rd(s1, 1037) in
  col == 0 ? fail(s1, 40) :
  dc == 0 ? fail(s1, 41) :
  cc == 0 ? fail(s1, 42) :
  exp_exc == 1 ? fail(s1, 43) :
  (col >= 2 && oc == 0) ? fail(s1, 44) :
  let rc = rd(s1, 1026) + 1 in
  reset_line(wr(s1, 1026, rc));

fn inc_opt_cnt(s:ints) -> ints =
  let oc = rd(s, 1037) in
  wr(s, 1037, oc + 1);

fn start_tok_in_mode(s:ints, m:int, c:int) -> ints =
  let s1 = wr(s, 1028, m) in
  tok_push(s1, c);

fn enter_client_sec(s:ints) -> ints =
  rd(s, 1031) == 0 ? fail(s, 13) :
  rd(s, 1033) == 1 ? fail(s, 14) :
  let s1 = wr(s, 1034, 1) in
  wr(s1, 1028, 4);

fn enter_opt_sec(s:ints) -> ints =
  rd(s, 1032) == 0 ? fail(s, 15) :
  rd(s, 1033) == 1 ? fail(s, 16) :
  let s1 = wr(s, 1034, 2) in
  wr(s1, 1028, 6);

fn mode1_colon(s:ints) -> ints =
  let s1 = flush_daemon_tok(s) in
  rd(s1, 1024) != 0 ? s1 :
  enter_client_sec(s1);

fn mode3_colon(s:ints) -> ints =
  let s1 = flush_client_tok(s) in
  rd(s1, 1024) != 0 ? s1 :
  enter_opt_sec(s1);

fn step_mode0(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 35 ? wr(s, 1028, 7) :
  c == 58 ? fail(s, 10) :
  c == 44 ? fail(s, 12) :
  start_tok_in_mode(s, 1, c);

fn step_mode1(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? wr(flush_daemon_tok(s), 1028, 2) :
  c == 44 ? wr(flush_daemon_tok(s), 1028, 2) :
  c == 58 ? mode1_colon(s) :
  tok_push(s, c);

fn step_mode2(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 44 ? s :
  c == 58 ? enter_client_sec(s) :
  start_tok_in_mode(s, 1, c);

fn step_mode3(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? wr(flush_client_tok(s), 1028, 4) :
  c == 44 ? wr(flush_client_tok(s), 1028, 4) :
  c == 58 ? mode3_colon(s) :
  tok_push(s, c);

fn step_mode4(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 44 ? s :
  c == 58 ? enter_opt_sec(s) :
  start_tok_in_mode(s, 3, c);

fn step_byte_body(s:ints, c:int) -> ints =
  let mode = rd(s, 1028) in
  mode == 7 ? s :
  rd(s, 1034) >= 2 ? (is_ws(c) == 1 ? s : inc_opt_cnt(s)) :
  mode == 0 ? step_mode0(s, c) :
  mode == 1 ? step_mode1(s, c) :
  mode == 2 ? step_mode2(s, c) :
  mode == 3 ? step_mode3(s, c) :
  mode == 4 ? step_mode4(s, c) :
  s;

fn on_lf(s:ints) -> ints =
  let s1 = wr(s, 1029, 0) in
  finish_line(s1);

fn parse_cb(s:ints, i:int, n:int) -> ints =
  i >= n ? s :
  rd(s, 1024) != 0 ? s :
  let c = rd(s, i) in
  let cr = rd(s, 1029) in
  (cr == 1 && c != 10) ? fail(s, 2) :
  is_bad_ctrl(c) == 1 ? fail(s, 3) :
  c == 13 ? wr(s, 1029, 1) :
  c == 10 ? on_lf(s) :
  step_byte_body(s, c);

fn clear_cb(s:ints, i:int, n:int) -> ints = wr(s, i, 0);

fn clear_input_and_state(s:ints) -> ints =
  let s1 = iterate(clear_cb, 512, s, 0) in
  let s2 = wr(s1, 1024, 0) in
  let s3 = wr(s2, 1025, 0) in
  let s4 = wr(s3, 1026, 0) in
  let s5 = wr(s4, 1029, 0) in
  reset_line(s5);

fn run_validate(s:ints, n:int) -> ints =
  (n <= 0 || n > 512) ? wr(s, 1024, 1) :
  let s1 = wr(s, 1025, n) in
  let s2 = iterate(parse_cb, n, s1, n) in
  rd(s2, 1024) != 0 ? s2 :
  rd(s2, 1029) == 1 ? fail(s2, 2) :
  finish_line(s2);

fn inc_passed(s:ints) -> ints =
  let p = rd(s, 7937) + 1 in
  wr(s, 7937, p);

fn record_check(s:ints, idx:int, ok:int) -> ints =
  let s1 = wr(s, 7944 + idx, ok) in
  ok == 1 ? inc_passed(s1) : wr(s1, 7939, idx + 1);

fn eval_case(s:ints, idx:int, n:int, expect_ok:int) -> ints =
  let s1 = run_validate(s, n) in
  let got_ok = rd(s1, 1024) == 0 ? 1 : 0 in
  let pass = got_ok == expect_ok ? 1 : 0 in
  record_check(s1, idx, pass);

fn put_sshd_col(s:ints) -> ints =
  let s1 = wr(s, 0, 115) in let s2 = wr(s1, 1, 115) in let s3 = wr(s2, 2, 104) in
  let s4 = wr(s3, 3, 100) in let s5 = wr(s4, 4, 32) in let s6 = wr(s5, 5, 58) in
  wr(s6, 6, 32);

fn put_all_at(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 65) in let s2 = wr(s1, p + 1, 76) in wr(s2, p + 2, 76);

fn put_except_at(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 69) in let s2 = wr(s1, p + 1, 88) in let s3 = wr(s2, p + 2, 67) in
  let s4 = wr(s3, p + 3, 69) in let s5 = wr(s4, p + 4, 80) in wr(s5, p + 5, 84);

fn put_ip_192_168_1_0(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 49) in let s2 = wr(s1, p + 1, 57) in let s3 = wr(s2, p + 2, 50) in
  let s4 = wr(s3, p + 3, 46) in let s5 = wr(s4, p + 4, 49) in let s6 = wr(s5, p + 5, 54) in
  let s7 = wr(s6, p + 6, 56) in let s8 = wr(s7, p + 7, 46) in let s9 = wr(s8, p + 8, 49) in
  let s10 = wr(s9, p + 9, 46) in wr(s10, p + 10, 48);

fn put_127_0_0_1(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 49) in let s2 = wr(s1, p + 1, 50) in let s3 = wr(s2, p + 2, 55) in
  let s4 = wr(s3, p + 3, 46) in let s5 = wr(s4, p + 4, 48) in let s6 = wr(s5, p + 5, 46) in
  let s7 = wr(s6, p + 6, 48) in let s8 = wr(s7, p + 7, 46) in wr(s8, p + 8, 49);

fn t01(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(put_sshd_col(s1), 7) in
  eval_case(wr(s2, 10, 10), 0, 11, 1);

fn t02(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(s1, 0) in
  let s3 = wr(s2, 3, 32) in let s4 = wr(s3, 4, 58) in let s5 = wr(s4, 5, 32) in
  let s6 = put_all_at(s5, 6) in
  eval_case(wr(s6, 9, 10), 1, 10, 1);

fn t03(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(s1, 0) in
  let s3 = wr(s2, 3, 32) in let s4 = wr(s3, 4, 58) in let s5 = wr(s4, 5, 32) in
  let s6 = wr(s5, 6, 76) in let s7 = wr(s6, 7, 79) in let s8 = wr(s7, 8, 67) in
  let s9 = wr(s8, 9, 65) in let s10 = wr(s9, 10, 76) in
  eval_case(wr(s10, 11, 10), 2, 12, 1);

fn t04(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_127_0_0_1(put_sshd_col(s1), 7) in
  eval_case(wr(s2, 16, 10), 3, 17, 1);

fn t05(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_ip_192_168_1_0(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 18, 47) in let s4 = wr(s3, 19, 50) in let s5 = wr(s4, 20, 52) in
  eval_case(wr(s5, 21, 10), 4, 22, 1);

fn t06(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_ip_192_168_1_0(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 18, 47) in
  let s4 = wr(s3, 19, 50) in let s5 = wr(s4, 20, 53) in let s6 = wr(s5, 21, 53) in
  let s7 = wr(s6, 22, 46) in
  let s8 = wr(s7, 23, 50) in let s9 = wr(s8, 24, 53) in let s10 = wr(s9, 25, 53) in
  let s11 = wr(s10, 26, 46) in
  let s12 = wr(s11, 27, 50) in let s13 = wr(s12, 28, 53) in let s14 = wr(s13, 29, 53) in
  let s15 = wr(s14, 30, 46) in let s16 = wr(s15, 31, 48) in
  eval_case(wr(s16, 32, 10), 5, 33, 1);

fn t07(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 49) in let s4 = wr(s3, 8, 48) in let s5 = wr(s4, 9, 46) in
  eval_case(wr(s5, 10, 10), 6, 11, 1);

fn t08(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 49) in let s4 = wr(s3, 8, 57) in let s5 = wr(s4, 9, 50) in
  let s6 = wr(s5, 10, 46) in
  let s7 = wr(s6, 11, 49) in let s8 = wr(s7, 12, 54) in let s9 = wr(s8, 13, 56) in
  let s10 = wr(s9, 14, 46) in
  eval_case(wr(s10, 15, 10), 7, 16, 1);

fn t09(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 46) in let s4 = wr(s3, 8, 101) in let s5 = wr(s4, 9, 120) in
  let s6 = wr(s5, 10, 46) in let s7 = wr(s6, 11, 105) in let s8 = wr(s7, 12, 111) in
  eval_case(wr(s8, 13, 10), 8, 14, 1);

fn t10(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 104) in let s4 = wr(s3, 8, 49) in let s5 = wr(s4, 9, 46) in
  let s6 = wr(s5, 10, 101) in let s7 = wr(s6, 11, 120) in let s8 = wr(s7, 12, 46) in
  let s9 = wr(s8, 13, 105) in let s10 = wr(s9, 14, 111) in
  eval_case(wr(s10, 15, 10), 9, 16, 1);

fn t11(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 75) in let s4 = wr(s3, 8, 78) in let s5 = wr(s4, 9, 79) in
  let s6 = wr(s5, 10, 87) in let s7 = wr(s6, 11, 78) in
  eval_case(wr(s7, 12, 10), 10, 13, 1);

fn t12(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 85) in let s4 = wr(s3, 8, 78) in let s5 = wr(s4, 9, 75) in
  let s6 = wr(s5, 10, 78) in let s7 = wr(s6, 11, 79) in let s8 = wr(s7, 12, 87) in
  let s9 = wr(s8, 13, 78) in
  eval_case(wr(s9, 14, 10), 11, 15, 1);

fn t13(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 80) in let s4 = wr(s3, 8, 65) in let s5 = wr(s4, 9, 82) in
  let s6 = wr(s5, 10, 65) in let s7 = wr(s6, 11, 78) in let s8 = wr(s7, 12, 79) in
  let s9 = wr(s8, 13, 73) in let s10 = wr(s9, 14, 68) in
  eval_case(wr(s10, 15, 10), 12, 16, 1);

fn t14(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = wr(s1, 0, 115) in let s3 = wr(s2, 1, 115) in let s4 = wr(s3, 2, 104) in
  let s5 = wr(s4, 3, 100) in let s6 = wr(s5, 4, 44) in let s7 = wr(s6, 5, 32) in
  let s8 = wr(s7, 6, 102) in let s9 = wr(s8, 7, 116) in let s10 = wr(s9, 8, 112) in
  let s11 = wr(s10, 9, 100) in let s12 = wr(s11, 10, 32) in let s13 = wr(s12, 11, 58) in
  let s14 = wr(s13, 12, 32) in
  let s15 = wr(s14, 13, 49) in let s16 = wr(s15, 14, 48) in let s17 = wr(s16, 15, 46) in
  let s18 = wr(s17, 16, 48) in let s19 = wr(s18, 17, 46) in let s20 = wr(s19, 18, 48) in
  let s21 = wr(s20, 19, 46) in let s22 = wr(s21, 20, 48) in let s23 = wr(s22, 21, 47) in
  let s24 = wr(s23, 22, 56) in let s25 = wr(s24, 23, 44) in let s26 = wr(s25, 24, 32) in
  let s27 = put_127_0_0_1(s26, 25) in
  eval_case(wr(s27, 34, 10), 13, 35, 1);

fn t15(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = wr(s1, 0, 97) in let s3 = wr(s2, 1, 32) in let s4 = wr(s3, 2, 98) in
  let s5 = wr(s4, 3, 32) in let s6 = wr(s5, 4, 58) in let s7 = wr(s6, 5, 32) in
  let s8 = wr(s7, 6, 99) in let s9 = wr(s8, 7, 32) in let s10 = wr(s9, 8, 100) in
  eval_case(wr(s10, 9, 10), 14, 10, 1);

fn t16(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(s1, 0) in
  let s3 = wr(s2, 3, 32) in
  let s4 = put_except_at(s3, 4) in
  let s5 = wr(s4, 10, 32) in
  let s6 = wr(s5, 11, 115) in let s7 = wr(s6, 12, 115) in let s8 = wr(s7, 13, 104) in
  let s9 = wr(s8, 14, 100) in let s10 = wr(s9, 15, 32) in let s11 = wr(s10, 16, 58) in
  let s12 = wr(s11, 17, 32) in
  let s13 = put_all_at(s12, 18) in
  eval_case(wr(s13, 21, 10), 15, 22, 1);

fn t17(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 10, 32) in
  let s4 = put_except_at(s3, 11) in
  let s5 = wr(s4, 17, 32) in let s6 = wr(s5, 18, 46) in let s7 = wr(s6, 19, 101) in
  let s8 = wr(s7, 20, 120) in
  eval_case(wr(s8, 21, 10), 16, 22, 1);

fn t18(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 10, 32) in let s4 = wr(s3, 11, 58) in let s5 = wr(s4, 12, 32) in
  let s6 = wr(s5, 13, 97) in let s7 = wr(s6, 14, 108) in let s8 = wr(s7, 15, 108) in
  let s9 = wr(s8, 16, 111) in let s10 = wr(s9, 17, 119) in
  eval_case(wr(s10, 18, 10), 17, 19, 1);

fn t19(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 10, 32) in let s4 = wr(s3, 11, 58) in let s5 = wr(s4, 12, 32) in
  let s6 = wr(s5, 13, 100) in let s7 = wr(s6, 14, 101) in let s8 = wr(s7, 15, 110) in
  let s9 = wr(s8, 16, 121) in
  eval_case(wr(s9, 17, 10), 18, 18, 1);

fn t20(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 10, 32) in let s4 = wr(s3, 11, 58) in let s5 = wr(s4, 12, 32) in
  let s6 = wr(s5, 13, 115) in let s7 = wr(s6, 14, 112) in let s8 = wr(s7, 15, 32) in
  let s9 = wr(s8, 16, 58) in let s10 = wr(s9, 17, 32) in let s11 = wr(s10, 18, 97) in
  eval_case(wr(s11, 19, 10), 19, 20, 1);

fn t21(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = wr(s1, 0, 35) in let s3 = wr(s2, 1, 32) in let s4 = wr(s3, 2, 99) in
  let s5 = wr(s4, 3, 10) in let s6 = wr(s5, 4, 10) in
  let s7 = wr(s6, 5, 115) in let s8 = wr(s7, 6, 58) in
  let s9 = put_all_at(s8, 7) in
  let s10 = wr(s9, 10, 13) in
  eval_case(wr(s10, 11, 10), 20, 12, 1);

fn t22(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = wr(s1, 0, 105) in let s3 = wr(s2, 1, 110) in let s4 = wr(s3, 2, 46) in
  let s5 = wr(s4, 3, 102) in let s6 = wr(s5, 4, 58) in
  let s7 = wr(s6, 5, 48) in let s8 = wr(s7, 6, 46) in let s9 = wr(s8, 7, 48) in
  let s10 = wr(s9, 8, 46) in let s11 = wr(s10, 9, 48) in let s12 = wr(s11, 10, 46) in
  let s13 = wr(s12, 11, 48) in let s14 = wr(s13, 12, 47) in let s15 = wr(s14, 13, 48) in
  let s16 = wr(s15, 14, 32) in
  let s17 = put_except_at(s16, 15) in
  let s18 = wr(s17, 21, 32) in
  let s19 = put_127_0_0_1(s18, 22) in
  eval_case(wr(s19, 31, 10), 21, 32, 1);

fn t23(s:ints) -> ints = eval_case(clear_input_and_state(s), 22, 0, 0);

fn t24(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = wr(s1, 0, 115) in let s3 = wr(s2, 1, 32) in
  let s4 = put_all_at(s3, 2) in
  eval_case(wr(s4, 5, 10), 23, 6, 0);

fn t25(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = wr(s1, 0, 32) in let s3 = wr(s2, 1, 58) in let s4 = wr(s3, 2, 32) in
  let s5 = put_all_at(s4, 3) in
  eval_case(wr(s5, 6, 10), 24, 7, 0);

fn t26(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  eval_case(wr(s2, 7, 10), 25, 8, 0);

fn t27(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 10) in let s4 = wr(s3, 8, 32) in
  eval_case(wr(s4, 9, 10), 26, 10, 0);

fn t28(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_except_at(s1, 0) in
  let s3 = wr(s2, 6, 32) in let s4 = wr(s3, 7, 58) in let s5 = wr(s4, 8, 32) in
  let s6 = put_all_at(s5, 9) in
  eval_case(wr(s6, 12, 10), 27, 13, 0);

fn t29(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(s1, 0) in
  let s3 = wr(s2, 3, 32) in
  let s4 = put_except_at(s3, 4) in
  let s5 = wr(s4, 10, 32) in let s6 = wr(s5, 11, 58) in let s7 = wr(s6, 12, 32) in
  let s8 = put_all_at(s7, 13) in
  eval_case(wr(s8, 16, 10), 28, 17, 0);

fn t30(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_except_at(put_sshd_col(s1), 7) in
  eval_case(wr(s2, 13, 10), 29, 14, 0);

fn t31(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 10, 32) in
  let s4 = put_except_at(s3, 11) in
  eval_case(wr(s4, 17, 10), 30, 18, 0);

fn t32(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(s1, 0) in
  let s3 = wr(s2, 3, 32) in
  let s4 = put_except_at(s3, 4) in
  let s5 = wr(s4, 10, 32) in
  let s6 = put_except_at(s5, 11) in
  let s7 = wr(s6, 17, 32) in let s8 = wr(s7, 18, 115) in
  let s9 = wr(s8, 19, 58) in
  let s10 = put_all_at(s9, 20) in
  eval_case(wr(s10, 23, 10), 31, 24, 0);

fn t33(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 50) in let s4 = wr(s3, 8, 53) in let s5 = wr(s4, 9, 54) in
  let s6 = wr(s5, 10, 46) in let s7 = wr(s6, 11, 48) in let s8 = wr(s7, 12, 46) in
  let s9 = wr(s8, 13, 48) in let s10 = wr(s9, 14, 46) in let s11 = wr(s10, 15, 49) in
  eval_case(wr(s11, 16, 10), 32, 17, 0);

fn t34(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_ip_192_168_1_0(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 17, 51) in let s4 = wr(s3, 18, 48) in let s5 = wr(s4, 19, 48) in
  eval_case(wr(s5, 20, 10), 33, 21, 0);

fn t35(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_ip_192_168_1_0(put_sshd_col(s1), 7) in
  eval_case(wr(s2, 16, 10), 34, 17, 0);

fn t36(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 49) in let s4 = wr(s3, 8, 46) in let s5 = wr(s4, 9, 50) in
  let s6 = wr(s5, 10, 46) in let s7 = wr(s6, 11, 51) in let s8 = wr(s7, 12, 46) in
  let s9 = wr(s8, 13, 52) in let s10 = wr(s9, 14, 46) in let s11 = wr(s10, 15, 53) in
  eval_case(wr(s11, 16, 10), 35, 17, 0);

fn t37(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_ip_192_168_1_0(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 18, 47) in let s4 = wr(s3, 19, 51) in let s5 = wr(s4, 20, 51) in
  eval_case(wr(s5, 21, 10), 36, 22, 0);

fn t38(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_ip_192_168_1_0(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 18, 47) in
  eval_case(wr(s3, 19, 10), 37, 20, 0);

fn t39(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_ip_192_168_1_0(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 18, 47) in
  let s4 = wr(s3, 19, 50) in let s5 = wr(s4, 20, 53) in let s6 = wr(s5, 21, 54) in
  let s7 = wr(s6, 22, 46) in let s8 = wr(s7, 23, 48) in let s9 = wr(s8, 24, 46) in
  let s10 = wr(s9, 25, 48) in let s11 = wr(s10, 26, 46) in let s12 = wr(s11, 27, 48) in
  eval_case(wr(s12, 28, 10), 38, 29, 0);

fn t40(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = wr(put_sshd_col(s1), 7, 46) in
  eval_case(wr(s2, 8, 10), 39, 9, 0);

fn t41(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_sshd_col(s1) in
  let s3 = wr(s2, 7, 97) in let s4 = wr(s3, 8, 46) in let s5 = wr(s4, 9, 46) in
  let s6 = wr(s5, 10, 98) in
  eval_case(wr(s6, 11, 10), 40, 12, 0);

fn t42(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 10, 32) in let s4 = wr(s3, 11, 58) in
  eval_case(wr(s4, 12, 10), 41, 13, 0);

fn t43(s:ints) -> ints =
  let s1 = clear_input_and_state(s) in
  let s2 = put_all_at(put_sshd_col(s1), 7) in
  let s3 = wr(s2, 10, 1) in
  eval_case(wr(s3, 11, 10), 42, 12, 0);

fn t44(s:ints) -> ints = eval_case(clear_input_and_state(s), 43, 513, 0);

fn run_part1(s:ints) -> ints =
  t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));

fn run_part2(s:ints) -> ints =
  t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));

fn run_part3(s:ints) -> ints =
  t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s)))))))))));

fn run_part4(s:ints) -> ints =
  t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(s)))))))))));

fn main(s:ints) -> ints =
  let h0 = wr(s, 7936, 0) in
  let h1 = wr(h0, 7937, 0) in
  let h2 = wr(h1, 7938, 44) in
  let h3 = wr(h2, 7939, 999) in
  let h4 = wr(h3, 7940, 1) in
  let h5 = wr(h4, 7941, 1) in
  let h6 = wr(h5, 7942, 1) in
  let h7 = wr(h6, 7943, 1212236868) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
