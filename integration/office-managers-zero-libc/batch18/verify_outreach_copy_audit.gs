// Pure-GS zero-libc replacement for integration/office-managers-zero-libc/batch18/verify_outreach_copy_audit.c
// suite_sha256("outreach-copy-audit-v1") = 0f1018c859e4bb7000e1b835a8f9d06c027a353738ae6d931fecdac5d4e739bd

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn len_step(st:int, i:int) -> int =
  (st & 1) != 0 ? st :
  let ai = (st >> 1) & 31 in
  cli_argv_byte(ai, i) == 0 ? ((i << 6) | (ai << 1) | 1) : st;

fn arg_len(ai:int) -> int =
  let r = iterate(len_step, 256, ai << 1) in
  (r & 1) != 0 ? (r >> 6) : 256;

fn p_ok_step(st:int, i:int) -> int =
  let ok = st & 1 in
  let done = (st >> 1) & 1 in
  (ok == 0 || done != 0) ? st :
  let ai = (st >> 2) & 31 in
  let n = (st >> 8) & 127 in
  let start = (st >> 15) & 1 in
  let pos = start + i in
  pos >= n ? (st | 2) :
  is_dig(cli_argv_byte(ai, pos)) == 0 ? 0 : st;

fn d_acc(val:int, ai:int, pos:int, n:int) -> int =
  pos >= n ? val : val * 10 + (cli_argv_byte(ai, pos) - 48);

fn p_om_val_s(ai:int, start:int, n:int) -> int =
  let v0 = d_acc(0, ai, start, n) in
  let v1 = d_acc(v0, ai, start + 1, n) in
  let v2 = d_acc(v1, ai, start + 2, n) in
  let v3 = d_acc(v2, ai, start + 3, n) in
  let v4 = d_acc(v3, ai, start + 4, n) in
  let v5 = d_acc(v4, ai, start + 5, n) in
  let v6 = d_acc(v5, ai, start + 6, n) in
  let v7 = d_acc(v6, ai, start + 7, n) in
  let v8 = d_acc(v7, ai, start + 8, n) in
  let v9 = d_acc(v8, ai, start + 9, n) in
  let v10 = d_acc(v9, ai, start + 10, n) in
  let v11 = d_acc(v10, ai, start + 11, n) in
  let v12 = d_acc(v11, ai, start + 12, n) in
  let v13 = d_acc(v12, ai, start + 13, n) in
  let v14 = d_acc(v13, ai, start + 14, n) in
  let v15 = d_acc(v14, ai, start + 15, n) in
  let v16 = d_acc(v15, ai, start + 16, n) in
  d_acc(v16, ai, start + 17, n);

fn parse_om_ok(ai:int) -> int =
  let n = arg_len(ai) in
  (n <= 0 || n >= 120) ? 0 :
  let neg = cli_argv_byte(ai, 0) == 45 ? 1 : 0 in
  let start = neg in
  let dlen = n - start in
  (dlen <= 0 || dlen > 18) ? 0 :
  let base = (start << 15) | (n << 8) | (neg << 7) | (ai << 2) | 1 in
  (iterate(p_ok_step, 19, base) & 1) == 0 ? 0 :
  dlen < 18 ? 1 :
  (p_om_val_s(ai, start, n) <= 900000000000000000 ? 1 : 0);

fn parse_om_val(ai:int) -> int =
  let n = arg_len(ai) in
  let neg = cli_argv_byte(ai, 0) == 45 ? 1 : 0 in
  let v = p_om_val_s(ai, neg, n) in
  neg == 1 ? (0 - v) : v;

effect(write) fn wb(c:int) -> int = sys_write_byte(1, c);
effect(write) fn eb(c:int) -> int = sys_write_byte(2, c);
effect(write) fn wi(v:int) -> int = sys_write_i64(1, v);

effect(write)
fn print_i64_nl(v:int) -> int = (wi(v) + wb(10)) >= 0 ? 0 : 0;

effect(write)
fn print_err_parse(u:int) -> int =
  (eb(69)+eb(82)+eb(82)+eb(95)+eb(80)+eb(65)+eb(82)+eb(83)+eb(69)+eb(10)) >= 0 ? 2 : 2;

effect(write)
fn print_err_mode(u:int) -> int =
  let z0 = eb(69)+eb(82)+eb(82)+eb(95)+eb(69)+eb(86)+eb(65)+eb(76)+eb(95) in
  let z1 = eb(77)+eb(79)+eb(68)+eb(69)+eb(10) in
  (z0 + z1) >= 0 ? 2 : 2;

// Domain logic
fn valid_ca(n:int, sk:int, top:int, anc:int, sus:int) -> int =
  (n < 0 || n > 10000) ? 0 :
  (sk < 0 || sk > n || top < 0 || top > n || anc < 0 || anc > n || sus < 0 || sus > n) ? 0 :
  (n == 0 || (sk >= 1 && top >= 1)) ? 1 : 0;

fn ca_flags(n:int, sk:int, top:int, anc:int, sus:int) -> int =
  valid_ca(n, sk, top, anc, sus) == 0 ? (0 - 1) :
  n == 0 ? 0 :
  let f_div = (n >= 8 && 4 * sk < n) ? 1 : 0 in
  let f_dom = (n >= 8 && 20 * top > 9 * n) ? 1 : 0 in
  let f_anc = (n >= 8 && 4 * anc < n) ? 1 : 0 in
  let f_sus = sus > 0 ? 1 : 0 in
  f_div + 2 * f_dom + 4 * f_anc + 8 * f_sus;

fn ca_issues(n:int, sk:int, top:int, anc:int, sus:int) -> int =
  valid_ca(n, sk, top, anc, sus) == 0 ? (0 - 1) :
  n == 0 ? 0 :
  let f_div = (n >= 8 && 4 * sk < n) ? 1 : 0 in
  let f_dom = (n >= 8 && 20 * top > 9 * n) ? 1 : 0 in
  let f_anc = (n >= 8 && 4 * anc < n) ? 1 : 0 in
  let f_sus = sus > 0 ? 1 : 0 in
  f_div + f_dom + f_anc + f_sus;

fn ca_state(n:int, sk:int, top:int, anc:int, sus:int) -> int =
  let fl = ca_flags(n, sk, top, anc, sus) in
  fl < 0 ? (0 - 1) :
  n == 0 ? 0 :
  (fl > 0 ? 2 : 1);

// Arg matchers
fn is_flag_eval(ai:int) -> int =
  arg_len(ai) != 6 ? 0 :
  eq_b(ai,0,45)&eq_b(ai,1,45)&eq_b(ai,2,101)&eq_b(ai,3,118)&eq_b(ai,4,97)&eq_b(ai,5,108);

fn is_flag_json(ai:int) -> int =
  arg_len(ai) != 6 ? 0 :
  eq_b(ai,0,45)&eq_b(ai,1,45)&eq_b(ai,2,106)&eq_b(ai,3,115)&eq_b(ai,4,111)&eq_b(ai,5,110);

fn is_flag_neg(ai:int) -> int =
  arg_len(ai) != 20 ? 0 :
  let a = eq_b(ai,0,45)&eq_b(ai,1,45)&eq_b(ai,2,115)&eq_b(ai,3,101)&eq_b(ai,4,108)&eq_b(ai,5,102)&eq_b(ai,6,45)&eq_b(ai,7,116)&eq_b(ai,8,101)&eq_b(ai,9,115) in
  let b = eq_b(ai,10,116)&eq_b(ai,11,45)&eq_b(ai,12,110)&eq_b(ai,13,101)&eq_b(ai,14,103)&eq_b(ai,15,97)&eq_b(ai,16,116)&eq_b(ai,17,105)&eq_b(ai,18,118)&eq_b(ai,19,101) in
  a & b;

fn is_m_state(ai:int) -> int =
  arg_len(ai) != 5 ? 0 :
  eq_b(ai,0,115)&eq_b(ai,1,116)&eq_b(ai,2,97)&eq_b(ai,3,116)&eq_b(ai,4,101);

fn is_m_flags(ai:int) -> int =
  arg_len(ai) != 5 ? 0 :
  eq_b(ai,0,102)&eq_b(ai,1,108)&eq_b(ai,2,97)&eq_b(ai,3,103)&eq_b(ai,4,115);

fn is_m_issues(ai:int) -> int =
  arg_len(ai) != 6 ? 0 :
  eq_b(ai,0,105)&eq_b(ai,1,115)&eq_b(ai,2,115)&eq_b(ai,3,117)&eq_b(ai,4,101)&eq_b(ai,5,115);

fn run_parity(u:int) -> int =
  (ca_state(0,0,0,0,0) == 0 ? 1 : 0) +
  (ca_flags(0,0,0,0,0) == 0 ? 1 : 0) +
  (ca_state(4,1,2,0,0) == 1 ? 1 : 0) +
  (ca_flags(4,1,2,0,0) == 0 ? 1 : 0) +
  (ca_state(10,3,4,3,0) == 1 ? 1 : 0) +
  (ca_flags(10,3,4,3,0) == 0 ? 1 : 0) +
  (ca_flags(10,2,4,3,0) == 1 ? 1 : 0) +
  (ca_flags(10,3,5,3,0) == 2 ? 1 : 0) +
  (ca_flags(10,3,4,2,0) == 4 ? 1 : 0) +
  (ca_flags(10,3,4,3,1) == 8 ? 1 : 0) +
  (ca_flags(10,2,5,2,1) == 15 ? 1 : 0) +
  (ca_issues(10,2,5,2,1) == 4 ? 1 : 0) +
  (ca_state(10,2,5,2,1) == 2 ? 1 : 0) +
  (ca_state(8,2,3,2,0) == 1 ? 1 : 0);

fn run_guards(u:int) -> int =
  (ca_state(0-1,0,0,0,0) == (0-1) ? 1 : 0) +
  (ca_state(10001,1,1,0,0) == (0-1) ? 1 : 0) +
  (ca_state(0,1,0,0,0) == (0-1) ? 1 : 0) +
  (ca_state(0,0,1,0,0) == (0-1) ? 1 : 0) +
  (ca_state(0,0,0,1,0) == (0-1) ? 1 : 0) +
  (ca_state(0,0,0,0,1) == (0-1) ? 1 : 0) +
  (ca_state(5,0,1,0,0) == (0-1) ? 1 : 0) +
  (ca_state(5,1,0,0,0) == (0-1) ? 1 : 0) +
  (ca_state(5,6,1,0,0) == (0-1) ? 1 : 0) +
  (ca_state(5,1,6,0,0) == (0-1) ? 1 : 0) +
  (ca_state(5,1,1,6,0) == (0-1) ? 1 : 0) +
  (ca_state(5,1,1,0,6) == (0-1) ? 1 : 0) +
  (ca_flags(5,0,1,0,0) == (0-1) ? 1 : 0) +
  (ca_issues(5,1,0,0,0) == (0-1) ? 1 : 0) +
  (ca_issues(5,1,1,0-1,0) == (0-1) ? 1 : 0);

effect(write)
fn print_neg(g:int) -> int =
  let z0 = wb(78)+wb(69)+wb(71)+wb(65)+wb(84)+wb(73)+wb(86)+wb(69)+wb(95)+wb(71)+wb(85)+wb(65)+wb(82)+wb(68)+wb(83)+wb(32) in
  let z1 = wb(112)+wb(97)+wb(115)+wb(115)+wb(101)+wb(100)+wb(61)+wi(g)+wb(10) in
  let _ = z0 + z1 in (g == 15 ? 0 : 1);

effect(write)
fn print_sha256(u:int) -> int =
  // 0f1018c859e4bb7000e1b835a8f9d06c027a353738ae6d931fecdac5d4e739bd
  let z0 = wb(48)+wb(102)+wb(49)+wb(48)+wb(49)+wb(56)+wb(99)+wb(56)+wb(53)+wb(57)+wb(101)+wb(52)+wb(98)+wb(98)+wb(55)+wb(48) in
  let z1 = wb(48)+wb(48)+wb(101)+wb(49)+wb(98)+wb(56)+wb(51)+wb(53)+wb(97)+wb(56)+wb(102)+wb(57)+wb(100)+wb(48)+wb(54)+wb(99) in
  let z2 = wb(48)+wb(50)+wb(55)+wb(97)+wb(51)+wb(53)+wb(51)+wb(55)+wb(51)+wb(56)+wb(97)+wb(101)+wb(54)+wb(100)+wb(57)+wb(51) in
  let z3 = wb(49)+wb(102)+wb(101)+wb(99)+wb(100)+wb(97)+wb(99)+wb(53)+wb(100)+wb(52)+wb(101)+wb(55)+wb(51)+wb(57)+wb(98)+wb(100) in
  (z0 + z1 + z2 + z3) >= 0 ? 0 : 0;

effect(write)
fn print_json(p:int, g:int) -> int =
  let ok = (p == 14 && g == 15) ? 1 : 0 in
  let tot = p + g in
  let fail = 29 - tot in
  let z0 = wb(123)+wb(34)+wb(109)+wb(111)+wb(100)+wb(117)+wb(108)+wb(101)+wb(34)+wb(58)+wb(34)+wb(111)+wb(117)+wb(116)+wb(114)+wb(101)+wb(97)+wb(99)+wb(104)+wb(45)+wb(99)+wb(111)+wb(112)+wb(121)+wb(45)+wb(97)+wb(117)+wb(100)+wb(105)+wb(116)+wb(34) in
  let z1 = wb(44)+wb(34)+wb(115)+wb(116)+wb(97)+wb(116)+wb(117)+wb(115)+wb(34)+wb(58)+wb(34)+(ok==1?(wb(80)+wb(65)+wb(83)+wb(83)):(wb(70)+wb(65)+wb(73)+wb(76)))+wb(34) in
  let z2 = wb(44)+wb(34)+wb(112)+wb(97)+wb(114)+wb(105)+wb(116)+wb(121)+wb(95)+wb(112)+wb(97)+wb(115)+wb(115)+wb(101)+wb(100)+wb(34)+wb(58)+wi(p) in
  let z3 = wb(44)+wb(34)+wb(103)+wb(117)+wb(97)+wb(114)+wb(100)+wb(115)+wb(95)+wb(112)+wb(97)+wb(115)+wb(115)+wb(101)+wb(100)+wb(34)+wb(58)+wi(g) in
  let z4 = wb(44)+wb(34)+wb(116)+wb(111)+wb(116)+wb(97)+wb(108)+wb(95)+wb(112)+wb(97)+wb(115)+wb(115)+wb(101)+wb(100)+wb(34)+wb(58)+wi(tot) in
  let z5 = wb(44)+wb(34)+wb(102)+wb(97)+wb(105)+wb(108)+wb(101)+wb(100)+wb(34)+wb(58)+wi(fail) in
  let z6 = wb(44)+wb(34)+wb(115)+wb(117)+wb(105)+wb(116)+wb(101)+wb(95)+wb(115)+wb(104)+wb(97)+wb(50)+wb(53)+wb(54)+wb(34)+wb(58)+wb(34)+print_sha256(0)+wb(34)+wb(125)+wb(10) in
  let _ = z0 + z1 + z2 + z3 + z4 + z5 + z6 in (ok == 1 ? 0 : 1);

effect(write)
fn print_default(p:int, g:int) -> int =
  let ok = (p == 14 && g == 15) ? 1 : 0 in
  let tot = p + g in
  let fail = 29 - tot in
  let z0 = wb(79)+wb(77)+wb(95)+wb(86)+wb(69)+wb(82)+wb(73)+wb(70)+wb(89)+wb(95)+wb(79)+wb(85)+wb(84)+wb(82)+wb(69)+wb(65)+wb(67)+wb(72)+wb(95)+wb(67)+wb(79)+wb(80)+wb(89)+wb(95)+wb(65)+wb(85)+wb(68)+wb(73)+wb(84)+wb(32) in
  let z1 = (ok==1?(wb(80)+wb(65)+wb(83)+wb(83)):(wb(70)+wb(65)+wb(73)+wb(76))) in
  let z2 = wb(32)+wb(112)+wb(97)+wb(114)+wb(105)+wb(116)+wb(121)+wb(61)+wi(p)+wb(47)+wi(14) in
  let z3 = wb(32)+wb(103)+wb(117)+wb(97)+wb(114)+wb(100)+wb(115)+wb(61)+wi(g)+wb(47)+wi(15) in
  let z4 = wb(32)+wb(116)+wb(111)+wb(116)+wb(97)+wb(108)+wb(61)+wi(tot) in
  let z5 = wb(32)+wb(102)+wb(97)+wb(105)+wb(108)+wb(101)+wb(100)+wb(61)+wi(fail)+wb(10) in
  let _ = z0 + z1 + z2 + z3 + z4 + z5 in (ok == 1 ? 0 : 1);

fn check_n_ok(n:int) -> int =
  (n >= 1 && parse_om_ok(3) == 0) || (n >= 2 && parse_om_ok(4) == 0) ||
  (n >= 3 && parse_om_ok(5) == 0) || (n >= 4 && parse_om_ok(6) == 0) ||
  (n >= 5 && parse_om_ok(7) == 0) ? 0 : 1;

effect(write)
fn do_eval(argc:int) -> int =
  let n = argc - 3 in
  check_n_ok(n) == 0 ? print_err_parse(0) :
  n < 5 ? print_i64_nl(0 - 1) :
  let a = parse_om_val(3) in let sk = parse_om_val(4) in
  let top = parse_om_val(5) in let anc = parse_om_val(6) in let sus = parse_om_val(7) in
  is_m_state(2) == 1 ? print_i64_nl(ca_state(a,sk,top,anc,sus)) :
  is_m_flags(2) == 1 ? print_i64_nl(ca_flags(a,sk,top,anc,sus)) :
  is_m_issues(2) == 1 ? print_i64_nl(ca_issues(a,sk,top,anc,sus)) :
  print_err_mode(0);

effect(write, exit_group)
fn main(u:int) -> int =
  let argc = cli_argc() in
  argc >= 3 && is_flag_eval(1) == 1 ? do_eval(argc) :
  argc == 2 && is_flag_neg(1) == 1 ? print_neg(run_guards(0)) :
  argc == 2 && is_flag_json(1) == 1 ? print_json(run_parity(0), run_guards(0)) :
  print_default(run_parity(0), run_guards(0));
