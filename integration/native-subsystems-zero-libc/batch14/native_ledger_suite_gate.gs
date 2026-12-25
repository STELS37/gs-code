// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/batch14/native_ledger_suite_gate.c
// Exit codes: 0=PASS, 2=usage/parse, 30=selftest fail, 147=ledger-state, 148=ledger-flow, 149=ledger-repeat

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// st: done(1) | ai(5) | len(8)
fn len_step(st:int, i:int) -> int =
  (st & 1) != 0 ? st :
  let ai = (st >> 1) & 31 in
  cli_argv_byte(ai, i) == 0 ? ((i << 6) | (ai << 1) | 1) : st;

fn arg_len(ai:int) -> int =
  let r = iterate(len_step, 128, ai << 1) in
  (r & 1) != 0 ? (r >> 6) : 128;

// Exact signed i64 parser using a tiny mmap buffer for (ok, val, idx, neg, len, ai)
// To stay completely pure & alias-free, validate first with parse_i64_ok, then parse with parse_i64_val.
// Maximum valid positive i64: 9223372036854775807.
fn p_ok_step(st:int, i:int) -> int =
  let ok = st & 1 in
  let done = (st >> 1) & 1 in
  (ok == 0 || done != 0) ? st :
  let ai = (st >> 2) & 31 in
  let neg = (st >> 7) & 1 in
  let n = (st >> 8) & 127 in
  let start = (st >> 15) & 1 in
  let pos = start + i in
  pos >= n ? (st | 2) :
  let c = cli_argv_byte(ai, pos) in
  is_dig(c) == 0 ? 0 : st;

fn p_ovf_step(acc:int, i:int) -> int = acc;

fn p_digits_ok(ai:int, start:int, n:int, neg:int) -> int =
  let dlen = n - start in
  (dlen <= 0 || dlen > 19) ? 0 :
  let base = (start << 15) | (n << 8) | (neg << 7) | (ai << 2) | 1 in
  (iterate(p_ok_step, 20, base) & 1) == 0 ? 0 :
  dlen < 19 ? 1 :
  // Exactly 19 digits: check against 9223372036854775807 (or ...8 if neg==1)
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
fn print_bal_sav(b:int, s:int) -> int =
  // {"balance":<b>,"savings":<s>}\n
  let z0 = wb(123) + wb(34) + wb(98) + wb(97) + wb(108) + wb(97) + wb(110) + wb(99) + wb(101) + wb(34) + wb(58) in
  let z1 = wi(b) in
  let z2 = wb(44) + wb(34) + wb(115) + wb(97) + wb(118) + wb(105) + wb(110) + wb(103) + wb(115) + wb(34) + wb(58) in
  let z3 = wi(s) in
  let z4 = wb(125) + wb(10) in
  (z0 + z1 + z2 + z3 + z4) >= 0 ? 0 : 0;

effect(write)
fn print_layout_ok(u:int) -> int =
  // LAYOUT_OK\n
  let z = wb(76) + wb(65) + wb(89) + wb(79) + wb(85) + wb(84) + wb(95) + wb(79) + wb(75) + wb(10) in
  z >= 0 ? 0 : 0;

effect(write)
fn print_selftest_ok(n:int) -> int =
  // SELFTEST_OK cases=<n>\n
  let z0 = wb(83) + wb(69) + wb(76) + wb(70) + wb(84) + wb(69) + wb(83) + wb(84) + wb(95) + wb(79) + wb(75) + wb(32) in
  let z1 = wb(99) + wb(97) + wb(115) + wb(101) + wb(115) + wb(61) in
  let z2 = wi(n) + wb(10) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

// CLI flag matchers
fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_transfer(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,116)==1 && eq_b(ai,3,114)==1 &&
  eq_b(ai,4,97)==1 && eq_b(ai,5,110)==1 && eq_b(ai,6,115)==1 && eq_b(ai,7,102)==1 &&
  eq_b(ai,8,101)==1 && eq_b(ai,9,114)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_swap(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,119)==1 &&
  eq_b(ai,4,97)==1 && eq_b(ai,5,112)==1 && eq_b(ai,6,0)==1 ? 1 : 0;

fn is_layout(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,108)==1 && eq_b(ai,3,97)==1 &&
  eq_b(ai,4,121)==1 && eq_b(ai,5,111)==1 && eq_b(ai,6,117)==1 && eq_b(ai,7,116)==1 &&
  eq_b(ai,8,0)==1 ? 1 : 0;

fn is_transfer_many(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,116)==1 && eq_b(ai,3,114)==1 &&
  eq_b(ai,4,97)==1 && eq_b(ai,5,110)==1 && eq_b(ai,6,115)==1 && eq_b(ai,7,102)==1 &&
  eq_b(ai,8,101)==1 && eq_b(ai,9,114)==1 && eq_b(ai,10,45)==1 && eq_b(ai,11,109)==1 &&
  eq_b(ai,12,97)==1 && eq_b(ai,13,110)==1 && eq_b(ai,14,121)==1 && eq_b(ai,15,0)==1 ? 1 : 0;

// Domain logic
fn ledger_transfer_rc(bal:int, sav:int, frz:int, amt:int) -> int =
  (bal < 0 || sav < 0 || frz != 0 || amt < 0 || amt > bal) ? 147 :
  sav > (9223372036854775807 - amt) ? 147 : 0;

fn ledger_swap_rc(bal:int, sav:int, frz:int) -> int =
  (bal < 0 || sav < 0 || frz != 0) ? 147 : 0;

fn ledger_flow_layout_rc(fw:int, rw:int) -> int =
  (fw <= 0 || rw <= 0) ? 148 :
  (rw > 1844674407370955161 || fw > 3074457345618258602) ? 148 :
  (5 * rw != 3 * fw - 64) ? 148 : 0;

fn ledger_transfer_many_rc(bal:int, sav:int, frz:int, amt:int, times:int) -> int =
  (bal < 0 || sav < 0 || frz != 0 || amt < 0 || times < 0) ? 149 :
  (amt > 0 && times > bal / amt) ? 149 :
  let delta = amt * times in
  sav > (9223372036854775807 - delta) ? 149 : 0;

effect(write)
fn run_selftest(u:int) -> int =
  let c1 = (ledger_transfer_rc(100, 50, 0, 30) == 0 && 100 - 30 == 70 && 50 + 30 == 80) ? 1 : 0 in
  let c2 = ledger_transfer_rc(100, 50, 1, 30) == 147 ? 1 : 0 in
  let c3 = ledger_transfer_rc(100, 50, 0, 101) == 147 ? 1 : 0 in
  let c4 = ledger_swap_rc(70, 80, 0) == 0 ? 1 : 0 in
  let c5 = ledger_swap_rc(70, 80, 1) == 147 ? 1 : 0 in
  let c6 = ledger_flow_layout_rc(688, 400) == 0 ? 1 : 0 in
  let c7 = ledger_flow_layout_rc(688, 401) == 148 ? 1 : 0 in
  let c8 = (ledger_transfer_many_rc(1000, 200, 0, 25, 10) == 0 && 1000 - 250 == 750 && 200 + 250 == 450) ? 1 : 0 in
  let c9 = (ledger_transfer_many_rc(1000000000000, 0, 0, 1, 1000000000000) == 0) ? 1 : 0 in
  let c10 = ledger_transfer_many_rc(100, 0, 0, 30, 4) == 149 ? 1 : 0 in
  let passed = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 in
  passed != 10 ? 30 : print_selftest_ok(passed);

effect(write)
fn do_transfer(u:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 || parse_i64_ok(5) == 0) ? 2 :
  let bal = parse_i64_val(2) in
  let sav = parse_i64_val(3) in
  let frz = parse_i64_val(4) in
  let amt = parse_i64_val(5) in
  let rc = ledger_transfer_rc(bal, sav, frz, amt) in
  rc != 0 ? rc : print_bal_sav(bal - amt, sav + amt);

effect(write)
fn do_swap(u:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? 2 :
  let bal = parse_i64_val(2) in
  let sav = parse_i64_val(3) in
  let frz = parse_i64_val(4) in
  let rc = ledger_swap_rc(bal, sav, frz) in
  rc != 0 ? rc : print_bal_sav(sav, bal);

effect(write)
fn do_layout(u:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0) ? 2 :
  let fw = parse_i64_val(2) in
  let rw = parse_i64_val(3) in
  let rc = ledger_flow_layout_rc(fw, rw) in
  rc != 0 ? rc : print_layout_ok(0);

effect(write)
fn do_transfer_many(u:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 ||
   parse_i64_ok(5) == 0 || parse_i64_ok(6) == 0) ? 2 :
  let bal = parse_i64_val(2) in
  let sav = parse_i64_val(3) in
  let frz = parse_i64_val(4) in
  let amt = parse_i64_val(5) in
  let times = parse_i64_val(6) in
  let rc = ledger_transfer_many_rc(bal, sav, frz, amt, times) in
  rc != 0 ? rc :
  let delta = amt * times in
  print_bal_sav(bal - delta, sav + delta);

effect(write)
fn main(u:int) -> int =
  let ac = cli_argc() in
  (ac == 2 && is_selftest(1) == 1) ? run_selftest(0) :
  (ac == 6 && is_transfer(1) == 1) ? do_transfer(0) :
  (ac == 5 && is_swap(1) == 1) ? do_swap(0) :
  (ac == 4 && is_layout(1) == 1) ? do_layout(0) :
  (ac == 7 && is_transfer_many(1) == 1) ? do_transfer_many(0) : 2;
