// Monit monitrc process/service monitor config validator in pure GS (zero-libc ELF64)
// Single-pass printable ASCII LF/CRLF validator supporting `#` comments, blank lines,
// and quoted `"..."` command strings:
//   - set daemon <N>                              (1..86400)
//   - set logfile <path>                          (absolute path [A-Za-z0-9_./-]+)
//   - set pidfile <path>                          (absolute path [A-Za-z0-9_./-]+)
//   - check process <name> with pidfile <path>    (name [A-Za-z0-9_.-]+, abs path)
//   - check host <name> with address <host>       (name/host [A-Za-z0-9_.-]+)
//   - check system <name>                         (name [A-Za-z0-9_.-]+)
//   - start program = "<cmd>"                     (requires active check block, non-empty cmd)
//   - stop program = "<cmd>"                      (requires active check block, non-empty cmd)
// Error codes:
//   0=valid, 1=empty/oversized, 2=ctrl/DEL/bare-CR, 3=unknown directive,
//   4=invalid set daemon, 5=invalid set logfile/pidfile path,
//   6=invalid check process, 7=invalid check host, 8=invalid check system,
//   9=start/stop before check, 10=invalid start/stop syntax, 11=unclosed quote/too many tokens
//
// Memory map (16384 ints):
//   0..511      : input document byte buffer
//   1000        : doc_len
//   1010..1016  : scanner state (prev_cr, in_tok, in_quote, in_comment, in_check, err, tok_cnt)
//   1040..1051  : token ranges (6 pairs: start, end)
//   4096..4139  : per-test pass flags (tid 0..43)
//   4200..4243  : per-test actual error codes
//   16000..16006: summary (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 5066574)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_lo(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_hi(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_name_ch(b:int) -> int =
  (is_lo(b)==1 || is_hi(b)==1 || is_digit(b)==1 || b==95 || b==46 || b==45) ? 1 : 0;
fn is_path_ch(b:int) -> int = (is_name_ch(b)==1 || b==47) ? 1 : 0;

fn eq3(s:ints, p:int, a:int, b:int, c:int) -> int =
  (r(s,p)==a && r(s,p+1)==b && r(s,p+2)==c) ? 1 : 0;
fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (eq3(s,p,a,b,c)==1 && r(s,p+3)==d) ? 1 : 0;

fn tok_s(s:ints, k:int) -> int = r(s, 1040 + k * 2);
fn tok_e(s:ints, k:int) -> int = r(s, 1040 + k * 2 + 1);
fn tok_n(s:ints, k:int) -> int = tok_e(s, k) - tok_s(s, k);

fn t_eq_set(s:ints, k:int) -> int =
  (tok_n(s,k)==3 && eq3(s, tok_s(s,k), 115,101,116)==1) ? 1 : 0;
fn t_eq_daemon(s:ints, k:int) -> int =
  (tok_n(s,k)==6 && eq3(s,tok_s(s,k),100,97,101)==1 && eq3(s,tok_s(s,k)+3,109,111,110)==1) ? 1 : 0;
fn t_eq_logfile(s:ints, k:int) -> int =
  (tok_n(s,k)==7 && eq4(s,tok_s(s,k),108,111,103,102)==1 && eq3(s,tok_s(s,k)+4,105,108,101)==1) ? 1 : 0;
fn t_eq_pidfile(s:ints, k:int) -> int =
  (tok_n(s,k)==7 && eq4(s,tok_s(s,k),112,105,100,102)==1 && eq3(s,tok_s(s,k)+4,105,108,101)==1) ? 1 : 0;
fn t_eq_check(s:ints, k:int) -> int =
  (tok_n(s,k)==5 && eq4(s,tok_s(s,k),99,104,101,99)==1 && r(s,tok_s(s,k)+4)==107) ? 1 : 0;
fn t_eq_process(s:ints, k:int) -> int =
  (tok_n(s,k)==7 && eq4(s,tok_s(s,k),112,114,111,99)==1 && eq3(s,tok_s(s,k)+4,101,115,115)==1) ? 1 : 0;
fn t_eq_host(s:ints, k:int) -> int =
  (tok_n(s,k)==4 && eq4(s,tok_s(s,k),104,111,115,116)==1) ? 1 : 0;
fn t_eq_system(s:ints, k:int) -> int =
  (tok_n(s,k)==6 && eq3(s,tok_s(s,k),115,121,115)==1 && eq3(s,tok_s(s,k)+3,116,101,109)==1) ? 1 : 0;
fn t_eq_with(s:ints, k:int) -> int =
  (tok_n(s,k)==4 && eq4(s,tok_s(s,k),119,105,116,104)==1) ? 1 : 0;
fn t_eq_address(s:ints, k:int) -> int =
  (tok_n(s,k)==7 && eq4(s,tok_s(s,k),97,100,100,114)==1 && eq3(s,tok_s(s,k)+4,101,115,115)==1) ? 1 : 0;
fn t_eq_start(s:ints, k:int) -> int =
  (tok_n(s,k)==5 && eq4(s,tok_s(s,k),115,116,97,114)==1 && r(s,tok_s(s,k)+4)==116) ? 1 : 0;
fn t_eq_stop(s:ints, k:int) -> int =
  (tok_n(s,k)==4 && eq4(s,tok_s(s,k),115,116,111,112)==1) ? 1 : 0;
fn t_eq_program(s:ints, k:int) -> int =
  (tok_n(s,k)==7 && eq4(s,tok_s(s,k),112,114,111,103)==1 && eq3(s,tok_s(s,k)+4,114,97,109)==1) ? 1 : 0;
fn t_eq_eq(s:ints, k:int) -> int =
  (tok_n(s,k)==1 && r(s,tok_s(s,k))==61) ? 1 : 0;

fn d_val(s:ints, p:int) -> int = is_digit(r(s, p))==1 ? (r(s, p) - 48) : -1;

fn parse_uint_5(s:ints, p:int, n:int) -> int =
  let d0 = n >= 1 ? d_val(s, p) : 0 in
  let d1 = n >= 2 ? d_val(s, p+1) : 0 in
  let d2 = n >= 3 ? d_val(s, p+2) : 0 in
  let d3 = n >= 4 ? d_val(s, p+3) : 0 in
  let d4 = n >= 5 ? d_val(s, p+4) : 0 in
  (n <= 0 || n > 5 || d0 < 0 || d1 < 0 || d2 < 0 || d3 < 0 || d4 < 0) ? -1 :
  n == 1 ? d0 :
  n == 2 ? d0*10 + d1 :
  n == 3 ? d0*100 + d1*10 + d2 :
  n == 4 ? d0*1000 + d1*100 + d2*10 + d3 :
  d0*10000 + d1*1000 + d2*100 + d3*10 + d4;

fn tok_name_ok(s:ints, k:int) -> int = (tok_n(s,k) > 0 && r(s, 1060 + k) == 1) ? 1 : 0;
fn tok_path_ok(s:ints, k:int) -> int =
  (tok_n(s,k) >= 2 && r(s, tok_s(s,k)) == 47 && r(s, 1070 + k) == 1) ? 1 : 0;
fn tok_qcmd_ok(s:ints, k:int) -> int =
  let a = tok_s(s, k) in
  let b = tok_e(s, k) in
  (b - a >= 3 && r(s, a) == 34 && r(s, b - 1) == 34) ? 1 : 0;

fn reset_line(s:ints) -> ints =
  let s1 = w(w(w(s, 1011, 0), 1012, 0), 1013, 0) in
  let s2 = w(s1, 1016, 0) in
  let s3 = w(w(w(s2, 1060, 1), 1061, 1), 1062, 1) in
  let s4 = w(w(w(s3, 1063, 1), 1064, 1), 1065, 1) in
  let s5 = w(w(w(s4, 1070, 1), 1071, 1), 1072, 1) in
  w(w(w(s5, 1073, 1), 1074, 1), 1075, 1);

fn eval_set(s:ints, tc:int) -> ints =
  t_eq_daemon(s, 1) == 1 ?
    (tc != 3 ? w(s, 1015, 4) :
     let v = parse_uint_5(s, tok_s(s, 2), tok_n(s, 2)) in
     (v >= 1 && v <= 86400) ? s : w(s, 1015, 4)) :
  (t_eq_logfile(s, 1) == 1 || t_eq_pidfile(s, 1) == 1) ?
    ((tc == 3 && tok_path_ok(s, 2) == 1) ? s : w(s, 1015, 5)) :
  w(s, 1015, 3);

fn eval_check(s:ints, tc:int) -> ints =
  t_eq_process(s, 1) == 1 ?
    ((tc == 5 && tok_name_ok(s, 2)==1 && t_eq_with(s, 3)==1 && t_eq_pidfile(s, 4)==1) ?
      w(s, 1015, 6) :
     (tc == 6 && tok_name_ok(s, 2)==1 && t_eq_with(s, 3)==1 && t_eq_pidfile(s, 4)==1 && tok_path_ok(s, 5)==1) ?
      w(s, 1014, 1) : w(s, 1015, 6)) :
  t_eq_host(s, 1) == 1 ?
    ((tc == 6 && tok_name_ok(s, 2)==1 && t_eq_with(s, 3)==1 && t_eq_address(s, 4)==1 && tok_name_ok(s, 5)==1) ?
      w(s, 1014, 1) : w(s, 1015, 7)) :
  t_eq_system(s, 1) == 1 ?
    ((tc == 3 && tok_name_ok(s, 2)==1) ?
      w(s, 1014, 1) : w(s, 1015, 8)) :
  w(s, 1015, 3);

fn eval_prog(s:ints, tc:int) -> ints =
  r(s, 1014) == 0 ? w(s, 1015, 9) :
    (tc == 4 && t_eq_program(s, 1)==1 && t_eq_eq(s, 2)==1 && tok_qcmd_ok(s, 3)==1) ?
      s : w(s, 1015, 10);

fn eval_line(s:ints) -> ints =
  let tc = r(s, 1016) in
  r(s, 1012) == 1 ? w(s, 1015, 11) :
  tc == 0 ? s :
  t_eq_set(s, 0) == 1 ? (tc < 2 ? w(s, 1015, 3) : eval_set(s, tc)) :
  t_eq_check(s, 0) == 1 ? (tc < 2 ? w(s, 1015, 3) : eval_check(s, tc)) :
  (t_eq_start(s, 0) == 1 || t_eq_stop(s, 0) == 1) ? eval_prog(s, tc) :
  w(s, 1015, 3);

fn fin_line(s:ints) -> ints =
  r(s, 1015) != 0 ? reset_line(s) : reset_line(eval_line(s));

fn upd_tok_flags(s:ints, k:int, b:int) -> ints =
  let nk = is_name_ch(b)==0 ? 0 : r(s, 1060 + k) in
  let pk = is_path_ch(b)==0 ? 0 : r(s, 1070 + k) in
  w(w(s, 1060 + k, nk), 1070 + k, pk);

fn start_tok(s:ints, i:int, b:int) -> ints =
  let tc = r(s, 1016) in
  tc >= 6 ? w(s, 1015, 11) :
    let s1 = w(w(w(s, 1040 + tc*2, i), 1040 + tc*2 + 1, i + 1), 1011, 1) in
    let s2 = w(s1, 1012, b == 34 ? 1 : 0) in
    let s3 = upd_tok_flags(s2, tc, b) in
    w(s3, 1016, tc + 1);

fn cont_tok(s:ints, i:int, b:int) -> ints =
  let k = r(s, 1016) - 1 in
  let s1 = w(s, 1040 + k*2 + 1, i + 1) in
  upd_tok_flags(s1, k, b);

fn scan_qbyte(s:ints, i:int, b:int) -> ints =
  let k = r(s, 1016) - 1 in
  let s1 = w(s, 1040 + k*2 + 1, i + 1) in
  b == 34 ? w(s1, 1012, 0) : s1;

fn scan_char(s:ints, i:int, b:int) -> ints =
  r(s, 1013) == 1 ? s :
  r(s, 1012) == 1 ? scan_qbyte(s, i, b) :
  r(s, 1011) == 1 ? (is_ws(b)==1 ? w(s, 1011, 0) : cont_tok(s, i, b)) :
  is_ws(b) == 1 ? s :
  b == 35 ? w(s, 1013, 1) :
  start_tok(s, i, b);

fn scan_byte_live(s:ints, i:int) -> ints =
  let b = r(s, i) in
  let pcr = r(s, 1010) in
  (pcr == 1 && b != 10) ? w(s, 1015, 2) :
  b == 13 ? w(s, 1010, 1) :
  b == 10 ? fin_line(w(s, 1010, 0)) :
  (b == 9 || (b >= 32 && b <= 126)) ? scan_char(w(s, 1010, 0), i, b) :
  w(s, 1015, 2);

fn scan_byte(s:ints, i:int) -> ints =
  (i >= r(s, 1000) || r(s, 1015) != 0) ? s : scan_byte_live(s, i);

fn validate_nz(s:ints, n:int) -> ints =
  let s0 = w(w(w(w(s, 1000, n), 1010, 0), 1014, 0), 1015, 0) in
  let s2 = iterate(scan_byte, n, reset_line(s0)) in
  r(s2, 1015) != 0 ? s2 :
  r(s2, 1010) == 1 ? w(s2, 1015, 2) :
  fin_line(s2);

fn validate_doc(s:ints, n:int) -> ints =
  (n <= 0 || n > 512) ? w(s, 1015, 1) : validate_nz(s, n);

fn rec_res(s:ints, tid:int, n:int, exp:int) -> ints =
  let sv = validate_doc(s, n) in
  let actual = r(sv, 1015) in
  w(w(sv, 4096 + tid, actual == exp ? 1 : 0), 4200 + tid, actual);

fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p+1, b);
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w2(s,p,a,b), p+2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w(w3(s,p,a,b,c), p+3, d);
fn w5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints = w(w4(s,p,a,b,c,d), p+4, e);
fn w6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = w(w5(s,p,a,b,c,d,e), p+5, f);
fn w8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w2(w6(s,p,a,b,c,d,e,f), p+6, g, h);

fn wr_set_daemon(s:ints, p:int) -> ints =
  w3(w8(s, p, 115,101,116,32,100,97,101,109), p+8, 111,110,32);
fn wr_set_log(s:ints, p:int) -> ints =
  w4(w8(s, p, 115,101,116,32,108,111,103,102), p+8, 105,108,101,32);
fn wr_set_pid(s:ints, p:int) -> ints =
  w4(w8(s, p, 115,101,116,32,112,105,100,102), p+8, 105,108,101,32);
fn wr_chk_proc(s:ints, p:int) -> ints =
  let s1 = w8(s, p, 99,104,101,99,107,32,112,114) in
  let s2 = w8(s1, p+8, 111,99,101,115,115,32,119,32) in
  let s3 = w8(s2, p+16, 119,105,116,104,32,112,105,100) in
  w8(s3, p+24, 102,105,108,101,32,47,112,10);
fn wr_chk_host(s:ints, p:int) -> ints =
  let s1 = w8(s, p, 99,104,101,99,107,32,104,111) in
  let s2 = w8(s1, p+8, 115,116,32,104,32,119,105,116) in
  let s3 = w8(s2, p+16, 104,32,97,100,100,114,101,115) in
  let s4 = w8(s3, p+24, 115,32,49,46,50,46,51,46) in
  w2(s4, p+32, 52,10);
fn wr_chk_sys(s:ints, p:int) -> ints =
  let s1 = w8(s, p, 99,104,101,99,107,32,115,121) in
  let s2 = w8(s1, p+8, 115,116,101,109,32,115,114,118) in
  w(s2, p+16, 10);
fn wr_start_p(s:ints, p:int) -> ints =
  let s1 = w8(s, p, 115,116,97,114,116,32,112,114) in
  w8(s1, p+8, 111,103,114,97,109,32,61,32);
fn wr_stop_p(s:ints, p:int) -> ints =
  let s1 = w8(s, p, 115,116,111,112,32,112,114,111) in
  w(w6(s1, p+8, 103,114,97,109,32,61), p+14, 32);

fn t00_06(s:ints) -> ints =
  let a0 = rec_res(w2(wr_set_daemon(s, 0), 11, 49, 10), 0, 13, 0) in
  let b0 = rec_res(w3(wr_set_daemon(a0, 0), 11, 54, 48, 10), 1, 14, 0) in
  let c0 = rec_res(w6(wr_set_daemon(b0, 0), 11, 56,54,52,48,48,10), 2, 17, 0) in
  let d0 = rec_res(w6(w(wr_set_log(c0, 0), 12, 47), 13, 97,46,108,111,103,10), 3, 19, 0) in
  let e0 = rec_res(w6(w(wr_set_pid(d0, 0), 12, 47), 13, 97,46,112,105,100,10), 4, 19, 0) in
  let f0 = rec_res(wr_chk_proc(e0, 0), 5, 32, 0) in
  rec_res(wr_chk_host(f0, 0), 6, 34, 0);

fn t07_13(s:ints) -> ints =
  let a0 = rec_res(wr_chk_sys(s, 0), 7, 17, 0) in
  let b1 = wr_start_p(wr_chk_proc(a0, 0), 32) in
  let b2 = w8(b1, 48, 34,47,98,105,110,47,97,34) in
  let b0 = rec_res(w(b2, 56, 10), 8, 57, 0) in
  let c1 = wr_stop_p(wr_chk_proc(b0, 0), 32) in
  let c2 = w8(c1, 47, 34,47,98,105,110,47,98,34) in
  let c0 = rec_res(w(c2, 55, 10), 9, 56, 0) in
  let d1 = wr_start_p(wr_chk_proc(c0, 0), 32) in
  let d2 = w8(d1, 48, 34,47,98,105,110,47,115,104) in
  let d3 = w8(d2, 56, 32,45,99,32,111,107,34,10) in
  let d0 = rec_res(d3, 10, 64, 0) in
  let e0 = rec_res(w4(wr_set_daemon(d0, 0), 11, 51,48,13,10), 11, 15, 0) in
  let f1 = w8(e0, 0, 35,32,104,101,108,108,111,10) in
  let f2 = w(f1, 8, 10) in
  let f0 = rec_res(w2(wr_set_daemon(f2, 9), 20, 53, 10), 12, 22, 0) in
  let g1 = w2(f0, 0, 32, 9) in
  rec_res(wr_chk_sys(g1, 2), 13, 19, 0);

fn t14_19(s:ints) -> ints =
  let a0 = rec_res(w2(wr_set_daemon(s, 0), 11, 49, 48), 14, 13, 0) in
  let b1 = wr_start_p(wr_chk_proc(a0, 0), 32) in
  let b2 = w5(b1, 48, 34,47,97,34,10) in
  let b3 = wr_stop_p(b2, 53) in
  let b0 = rec_res(w5(b3, 68, 34,47,98,34,10), 15, 73, 0) in
  let c0 = rec_res(w5(b0, 0, 35,32,111,107,10), 16, 5, 0) in
  let d1 = w4(wr_set_daemon(c0, 0), 11, 49,50,48,10) in
  let d0 = rec_res(wr_chk_host(d1, 15), 17, 49, 0) in
  let e1 = wr_set_log(d0, 0) in
  let e2 = w8(e1, 12, 47,118,97,114,47,108,111,103) in
  let e0 = rec_res(w6(w(e2, 20, 47), 21, 109,46,108,111,103,10), 18, 27, 0) in
  let f1 = w8(e0, 0, 99,104,101,99,107,32,115,121) in
  let f2 = w5(f1, 8, 115,116,101,109,32) in
  rec_res(w8(f2, 13, 97,95,49,45,50,46,51,10), 19, 21, 0);

fn t20_25(s:ints) -> ints =
  let a0 = rec_res(s, 20, 0, 1) in
  let b0 = rec_res(a0, 21, 513, 1) in
  let c0 = rec_res(w(w2(wr_set_daemon(b0, 0), 11, 49, 10), 13, 1), 22, 14, 2) in
  let d0 = rec_res(w3(wr_set_daemon(c0, 0), 11, 49, 13, 97), 23, 14, 2) in
  let e0 = rec_res(w(w2(wr_set_daemon(d0, 0), 11, 49, 10), 13, 127), 24, 14, 2) in
  rec_res(w8(e0, 0, 102,111,111,32,98,97,114,10), 25, 8, 3);

fn t26_31(s:ints) -> ints =
  let a1 = w8(s, 0, 115,101,116,32,102,111,111,32) in
  let a0 = rec_res(w2(a1, 8, 49, 10), 26, 10, 3) in
  let b0 = rec_res(w2(wr_set_daemon(a0, 0), 11, 48, 10), 27, 13, 4) in
  let c0 = rec_res(w6(wr_set_daemon(b0, 0), 11, 56,54,52,48,49,10), 28, 17, 4) in
  let d0 = rec_res(w4(wr_set_daemon(c0, 0), 11, 97,98,99,10), 29, 15, 4) in
  let e0 = rec_res(w(wr_set_daemon(d0, 0), 10, 10), 30, 11, 4) in
  rec_res(w6(wr_set_daemon(e0, 0), 11, 49,48,32,50,48,10), 31, 17, 4);

fn t32_37(s:ints) -> ints =
  let a1 = wr_set_log(s, 0) in
  let a0 = rec_res(w8(a1, 12, 114,101,108,46,108,111,103,10), 32, 20, 5) in
  let b0 = rec_res(w2(wr_set_pid(a0, 0), 12, 47, 10), 33, 14, 5) in
  let c0 = rec_res(w(wr_set_log(b0, 0), 11, 10), 34, 12, 5) in
  let d1 = wr_chk_proc(c0, 0) in
  let d0 = rec_res(w4(d1, 29, 114,101,108,10), 35, 33, 6) in
  let e1 = wr_chk_proc(d0, 0) in
  let e0 = rec_res(w(e1, 28, 10), 36, 29, 6) in
  let f1 = wr_chk_host(e0, 0) in
  rec_res(w4(f1, 26, 49,47,50,10), 37, 30, 7);

fn t38_43(s:ints) -> ints =
  let a1 = wr_chk_sys(s, 0) in
  let a0 = rec_res(w(a1, 12, 10), 38, 13, 8) in
  let b1 = wr_start_p(a0, 0) in
  let b0 = rec_res(w5(b1, 16, 34,47,97,34,10), 39, 21, 9) in
  let c1 = wr_stop_p(b0, 0) in
  let c0 = rec_res(w5(c1, 15, 34,47,97,34,10), 40, 20, 9) in
  let d1 = wr_start_p(wr_chk_proc(c0, 0), 32) in
  let d0 = rec_res(w3(d1, 48, 34,34,10), 41, 51, 10) in
  let e1 = w8(wr_chk_proc(d0, 0), 32, 115,116,97,114,116,32,112,114) in
  let e2 = w8(e1, 40, 111,103,114,97,109,32,47,97) in
  let e0 = rec_res(w(e2, 48, 10), 42, 49, 10) in
  let f1 = wr_start_p(wr_chk_proc(e0, 0), 32) in
  rec_res(w4(f1, 48, 34,47,97,10), 43, 52, 11);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 4096 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let s0 = t00_06(s) in
  let s1 = t07_13(s0) in
  let s2 = t14_19(s1) in
  let s3 = t20_25(s2) in
  let s4 = t26_31(s3) in
  let s5 = t32_37(s4) in
  let s6 = t38_43(s5) in
  let u0 = w(s6, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 5066574) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
