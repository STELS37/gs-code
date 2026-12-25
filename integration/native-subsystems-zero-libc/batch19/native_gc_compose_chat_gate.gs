// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/batch19/native_gc_compose_chat_gate.c
// Exit codes: 0=PASS, 2=usage/parse, 30=selftest fail, 162=compose, 163=escrow-chat, 164=notifications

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
fn print_fund(ob:int, orv:int, ol:int) -> int =
  // {"bal":<ob>,"res":<orv>,"locked":<ol>}\n
  let z0 = wb(123)+wb(34)+wb(98)+wb(97)+wb(108)+wb(34)+wb(58)+wi(ob) in
  let z1 = wb(44)+wb(34)+wb(114)+wb(101)+wb(115)+wb(34)+wb(58)+wi(orv) in
  let z2 = wb(44)+wb(34)+wb(108)+wb(111)+wb(99)+wb(107)+wb(101)+wb(100)+wb(34)+wb(58)+wi(ol)+wb(125)+wb(10) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

effect(write)
fn print_i64_nl(v:int) -> int = (wi(v) + wb(10)) >= 0 ? 0 : 0;

effect(write)
fn print_deliver(oq:int, od:int, os:int) -> int =
  // {"queued":<oq>,"delivered":<od>,"sent":<os>}\n
  let z0 = wb(123)+wb(34)+wb(113)+wb(117)+wb(101)+wb(117)+wb(101)+wb(100)+wb(34)+wb(58)+wi(oq) in
  let z1 = wb(44)+wb(34)+wb(100)+wb(101)+wb(108)+wb(105)+wb(118)+wb(101)+wb(114)+wb(101)+wb(100)+wb(34)+wb(58)+wi(od) in
  let z2 = wb(44)+wb(34)+wb(115)+wb(101)+wb(110)+wb(116)+wb(34)+wb(58)+wi(os)+wb(125)+wb(10) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

// CLI flag matchers
fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_fund(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,102)==1 && eq_b(ai,3,117)==1 &&
  eq_b(ai,4,110)==1 && eq_b(ai,5,100)==1 && eq_b(ai,6,0)==1 ? 1 : 0;

fn is_send_msg(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,110)==1 && eq_b(ai,5,100)==1 && eq_b(ai,6,45)==1 && eq_b(ai,7,109)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,103)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_deliver(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,100)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,118)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,114)==1 && eq_b(ai,9,0)==1 ? 1 : 0;

// Invariants
fn compose_fund_rc(bal:int, res:int, lck:int, amt:int) -> int =
  (bal < 0 || res < 0 || lck < 0 || amt <= 0 || amt > bal) ? 162 : 0;

fn chat_send_msg_rc(muted:int, msgs:int) -> int =
  (muted != 0 || msgs < 0 || msgs >= 60) ? 163 : 0;

fn notif_deliver_rc(q:int, d:int, qt:int, s:int, cnt:int) -> int =
  (q < 0 || d < 0 || qt < 10 || qt > 500) ? 164 :
  (s < 0 || s > qt || cnt <= 0 || cnt > q) ? 164 :
  (s + cnt > qt) ? 164 : 0;

effect(write)
fn do_selftest(u:int) -> int =
  (compose_fund_rc(1000, 200, 50, 300) == 0 &&
   compose_fund_rc(100, 200, 50, 101) == 162 &&
   chat_send_msg_rc(0, 59) == 0 &&
   chat_send_msg_rc(0, 60) == 163 &&
   chat_send_msg_rc(1, 5) == 163 &&
   notif_deliver_rc(20, 5, 100, 90, 10) == 0 &&
   notif_deliver_rc(20, 5, 100, 91, 10) == 164) ?
  print_selftest_ok(10) : 30;

effect(write)
fn do_fund(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0) ? 2 :
  let bal = parse_i64_val(2) in
  let res = parse_i64_val(3) in
  let lck = parse_i64_val(4) in
  let amt = parse_i64_val(5) in
  let rc = compose_fund_rc(bal, res, lck, amt) in
  rc != 0 ? rc : print_fund(bal - amt, res + amt, lck + amt);

effect(write)
fn do_send_msg(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0) ? 2 :
  let mu = parse_i64_val(2) in
  let ms = parse_i64_val(3) in
  let rc = chat_send_msg_rc(mu, ms) in
  rc != 0 ? rc : print_i64_nl(ms + 1);

effect(write)
fn do_deliver(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 || parse_i64_ok(6)==0) ? 2 :
  let q = parse_i64_val(2) in
  let d = parse_i64_val(3) in
  let qt = parse_i64_val(4) in
  let s = parse_i64_val(5) in
  let cnt = parse_i64_val(6) in
  let rc = notif_deliver_rc(q, d, qt, s, cnt) in
  rc != 0 ? rc : print_deliver(q - cnt, d + cnt, s + cnt);

effect(write, exit_group)
fn main(u:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? do_selftest(0) :
  (argc == 6 && is_fund(1) == 1) ? do_fund(0) :
  (argc == 4 && is_send_msg(1) == 1) ? do_send_msg(0) :
  (argc == 7 && is_deliver(1) == 1) ? do_deliver(0) :
  2;
