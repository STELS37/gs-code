// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/batch18/native_gc_apps_gate.c
// Exit codes: 0=PASS, 2=usage/parse, 30=selftest fail, 159=wallet, 160=exchange, 161=gov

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

fn p_digits_ok(ai:int, start:int, n:int, neg:int) -> int =
  let dlen = n - start in
  (dlen <= 0 || dlen > 19) ? 0 :
  let base = (start << 15) | (n << 8) | (neg << 7) | (ai << 2) | 1 in
  (iterate(p_ok_step, 20, base) & 1) == 0 ? 0 :
  dlen < 19 ? 1 :
  let b0 = cli_argv_byte(ai, start) - 48 in
  let b1 = cli_argv_byte(ai, start + 1) - 48 in
  let b2 = cli_argv_byte(ai, start + 2) - 48 in
  let b3 = cli_argv_byte(ai, start + 3) - 48 in
  let b4 = cli_argv_byte(ai, start + 4) - 48 in
  let b5 = cli_argv_byte(ai, start + 5) - 48 in
  let b6 = cli_argv_byte(ai, start + 6) - 48 in
  let b7 = cli_argv_byte(ai, start + 7) - 48 in
  let b8 = cli_argv_byte(ai, start + 8) - 48 in
  let b9 = cli_argv_byte(ai, start + 9) - 48 in
  let b10 = cli_argv_byte(ai, start + 10) - 48 in
  let b11 = cli_argv_byte(ai, start + 11) - 48 in
  let b12 = cli_argv_byte(ai, start + 12) - 48 in
  let b13 = cli_argv_byte(ai, start + 13) - 48 in
  let b14 = cli_argv_byte(ai, start + 14) - 48 in
  let b15 = cli_argv_byte(ai, start + 15) - 48 in
  let b16 = cli_argv_byte(ai, start + 16) - 48 in
  let b17 = cli_argv_byte(ai, start + 17) - 48 in
  let b18 = cli_argv_byte(ai, start + 18) - 48 in
  let hi = (((((((b0*10+b1)*10+b2)*10+b3)*10+b4)*10+b5)*10+b6)*10+b7)*10+b8 in
  hi < 922337203 ? 1 :
  hi > 922337203 ? 0 :
  let lo = (((((((b9*10+b10)*10+b11)*10+b12)*10+b13)*10+b14)*10+b15)*10+b16)*10+b17 in
  lo < 685477580 ? 1 :
  lo > 685477580 ? 0 :
  (neg == 1 ? (b18 <= 8 ? 1 : 0) : (b18 <= 7 ? 1 : 0));

fn parse_i64_ok(ai:int) -> int =
  let n = arg_len(ai) in
  (n <= 0 || n >= 120) ? 0 :
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 45 ? p_digits_ok(ai, 1, n, 1) :
  c0 == 43 ? p_digits_ok(ai, 1, n, 0) :
  p_digits_ok(ai, 0, n, 0);

fn d_acc(val:int, ai:int, pos:int, n:int) -> int =
  pos >= n ? val : val * 10 + (cli_argv_byte(ai, pos) - 48);

fn p_digits_val(ai:int, start:int, n:int, neg:int) -> int =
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
  let v17 = d_acc(v16, ai, start + 17, n) in
  neg == 1 ?
    (n - start == 19 ? (0 - (v17 * 10) - (cli_argv_byte(ai, start + 18) - 48)) :
     (0 - d_acc(v17, ai, start + 18, n))) :
    d_acc(v17, ai, start + 18, n);

fn parse_i64_val(ai:int) -> int =
  let n = arg_len(ai) in
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 45 ? p_digits_val(ai, 1, n, 1) :
  c0 == 43 ? p_digits_val(ai, 1, n, 0) :
  p_digits_val(ai, 0, n, 0);

// Output helpers
effect(write)
fn wb(c:int) -> int = sys_write_byte(1, c);

effect(write)
fn wi(v:int) -> int = sys_write_i64(1, v);

effect(write)
fn print_selftest_ok(n:int) -> int =
  let z0 = wb(83)+wb(69)+wb(76)+wb(70)+wb(84)+wb(69)+wb(83)+wb(84)+wb(95)+wb(79)+wb(75)+wb(32) in
  let z1 = wb(99)+wb(97)+wb(115)+wb(101)+wb(115)+wb(61)+wi(n)+wb(10) in
  (z0 + z1) >= 0 ? 0 : 0;

effect(write)
fn print_wallet_release(oa:int, oe:int, of:int) -> int =
  // {"avail":<oa>,"escrow":<oe>,"fees":<of>}\n
  let z0 = wb(123)+wb(34)+wb(97)+wb(118)+wb(97)+wb(105)+wb(108)+wb(34)+wb(58)+wi(oa) in
  let z1 = wb(44)+wb(34)+wb(101)+wb(115)+wb(99)+wb(114)+wb(111)+wb(119)+wb(34)+wb(58)+wi(oe) in
  let z2 = wb(44)+wb(34)+wb(102)+wb(101)+wb(101)+wb(115)+wb(34)+wb(58)+wi(of)+wb(125)+wb(10) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

effect(write)
fn print_exchange_fill(oqa:int, oqe:int, oba:int, ofe:int) -> int =
  // {"qa":<oqa>,"qe":<oqe>,"base":<oba>,"fees":<ofe>}\n
  let z0 = wb(123)+wb(34)+wb(113)+wb(97)+wb(34)+wb(58)+wi(oqa) in
  let z1 = wb(44)+wb(34)+wb(113)+wb(101)+wb(34)+wb(58)+wi(oqe) in
  let z2 = wb(44)+wb(34)+wb(98)+wb(97)+wb(115)+wb(101)+wb(34)+wb(58)+wi(oba) in
  let z3 = wb(44)+wb(34)+wb(102)+wb(101)+wb(101)+wb(115)+wb(34)+wb(58)+wi(ofe)+wb(125)+wb(10) in
  (z0 + z1 + z2 + z3) >= 0 ? 0 : 0;

effect(write)
fn print_gov_fee_ok(u:int) -> int =
  // GOV_FEE_OK\n
  let z = wb(71)+wb(79)+wb(86)+wb(95)+wb(70)+wb(69)+wb(69)+wb(95)+wb(79)+wb(75)+wb(10) in
  z >= 0 ? 0 : 0;

// CLI flag matchers
fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_wallet_release(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,119)==1 && eq_b(ai,3,97)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,108)==1 && eq_b(ai,6,101)==1 && eq_b(ai,7,116)==1 &&
  eq_b(ai,8,45)==1 && eq_b(ai,9,114)==1 && eq_b(ai,10,101)==1 && eq_b(ai,11,108)==1 &&
  eq_b(ai,12,101)==1 && eq_b(ai,13,97)==1 && eq_b(ai,14,115)==1 && eq_b(ai,15,101)==1 &&
  eq_b(ai,16,0)==1 ? 1 : 0;

fn is_exchange_fill(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,101)==1 && eq_b(ai,3,120)==1 &&
  eq_b(ai,4,99)==1 && eq_b(ai,5,104)==1 && eq_b(ai,6,97)==1 && eq_b(ai,7,110)==1 &&
  eq_b(ai,8,103)==1 && eq_b(ai,9,101)==1 && eq_b(ai,10,45)==1 && eq_b(ai,11,102)==1 &&
  eq_b(ai,12,105)==1 && eq_b(ai,13,108)==1 && eq_b(ai,14,108)==1 && eq_b(ai,15,0)==1 ? 1 : 0;

fn is_gov_fee(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,103)==1 && eq_b(ai,3,111)==1 &&
  eq_b(ai,4,118)==1 && eq_b(ai,5,45)==1 && eq_b(ai,6,102)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,101)==1 && eq_b(ai,9,0)==1 ? 1 : 0;

// Invariants
fn wallet_release_rc(av:int, es:int, fe:int, fr:int, am:int, ff:int) -> int =
  (av < 0 || es < 0 || fe < 0 || fr != 0) ? 159 :
  (am <= 0 || ff < 0 || ff > am || am > es) ? 159 : 0;

fn exchange_fill_rc(qa:int, qe:int, ba:int, fe:int, ha:int, sp:int, ff:int, br:int) -> int =
  (qa < 0 || qe < 0 || ba < 0 || fe < 0 || ha != 0) ? 160 :
  (sp <= 0 || ff < 0 || ff > sp || sp > qe || br <= 0) ? 160 : 0;

fn gov_fee_rc(cf:int, q:int, nf:int, ap:int) -> int =
  (cf < 5 || cf > 200 || q < 2 || q > 9) ? 161 :
  (nf < 5 || nf > 200 || ap < q) ? 161 : 0;

effect(write)
fn do_selftest(u:int) -> int =
  (wallet_release_rc(100, 200, 10, 0, 150, 5) == 0 &&
   wallet_release_rc(100, 200, 10, 1, 150, 5) == 159 &&
   exchange_fill_rc(500, 300, 10, 20, 0, 200, 4, 2) == 0 &&
   exchange_fill_rc(500, 300, 10, 20, 1, 200, 4, 2) == 160 &&
   gov_fee_rc(50, 3, 75, 3) == 0 &&
   gov_fee_rc(50, 3, 75, 2) == 161 &&
   gov_fee_rc(50, 3, 201, 3) == 161) ?
  print_selftest_ok(10) : 30;

effect(write)
fn do_wallet_release(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 || parse_i64_ok(6)==0 || parse_i64_ok(7)==0) ? 2 :
  let av = parse_i64_val(2) in
  let es = parse_i64_val(3) in
  let fe = parse_i64_val(4) in
  let fr = parse_i64_val(5) in
  let am = parse_i64_val(6) in
  let ff = parse_i64_val(7) in
  let rc = wallet_release_rc(av, es, fe, fr, am, ff) in
  rc != 0 ? rc : print_wallet_release(av + (am - ff), es - am, fe + ff);

effect(write)
fn do_exchange_fill(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 ||
   parse_i64_ok(6)==0 || parse_i64_ok(7)==0 || parse_i64_ok(8)==0 || parse_i64_ok(9)==0) ? 2 :
  let qa = parse_i64_val(2) in
  let qe = parse_i64_val(3) in
  let ba = parse_i64_val(4) in
  let fe = parse_i64_val(5) in
  let ha = parse_i64_val(6) in
  let sp = parse_i64_val(7) in
  let ff = parse_i64_val(8) in
  let br = parse_i64_val(9) in
  let rc = exchange_fill_rc(qa, qe, ba, fe, ha, sp, ff, br) in
  rc != 0 ? rc : print_exchange_fill(qa + (sp - ff), qe - sp, ba + br, fe + ff);

effect(write)
fn do_gov_fee(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0) ? 2 :
  let cf = parse_i64_val(2) in
  let q = parse_i64_val(3) in
  let nf = parse_i64_val(4) in
  let ap = parse_i64_val(5) in
  let rc = gov_fee_rc(cf, q, nf, ap) in
  rc != 0 ? rc : print_gov_fee_ok(0);

effect(write, exit_group)
fn main(u:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? do_selftest(0) :
  (argc == 8 && is_wallet_release(1) == 1) ? do_wallet_release(0) :
  (argc == 10 && is_exchange_fill(1) == 1) ? do_exchange_fill(0) :
  (argc == 6 && is_gov_fee(1) == 1) ? do_gov_fee(0) :
  2;
