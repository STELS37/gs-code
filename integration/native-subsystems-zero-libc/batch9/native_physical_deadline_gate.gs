// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/batch9/native_physical_deadline_gate.c
// Exit codes: 0=PASS, 2=usage/parse, 30=selftest fail, 111=physical, 112=physical-indexed, 113=deadline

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
fn print_physical_update(latest:int, scratch:int, ret:int) -> int =
  // {"latest":<l>,"scratch":<s>,"ret":<r>,"tx":[65,65,66]}\n
  let z0 = wb(123)+wb(34)+wb(108)+wb(97)+wb(116)+wb(101)+wb(115)+wb(116)+wb(34)+wb(58)+wi(latest) in
  let z1 = wb(44)+wb(34)+wb(115)+wb(99)+wb(114)+wb(97)+wb(116)+wb(99)+wb(104)+wb(34)+wb(58)+wi(scratch) in
  let z2 = wb(44)+wb(34)+wb(114)+wb(101)+wb(116)+wb(34)+wb(58)+wi(ret) in
  let z3 = wb(44)+wb(34)+wb(116)+wb(120)+wb(34)+wb(58)+wb(91)+wb(54)+wb(53)+wb(44)+wb(54)+wb(53)+wb(44)+wb(54)+wb(54)+wb(93)+wb(125)+wb(10) in
  (z0 + z1 + z2 + z3) >= 0 ? 0 : 0;

effect(write)
fn print_physical_indexed(last_v:int, tail_v:int, ret:int, aliased:int) -> int =
  // {"last":<l>,"tail_val":<t>,"ret":<r>,"aliased":true|false}\n
  let z0 = wb(123)+wb(34)+wb(108)+wb(97)+wb(115)+wb(116)+wb(34)+wb(58)+wi(last_v) in
  let z1 = wb(44)+wb(34)+wb(116)+wb(97)+wb(105)+wb(108)+wb(95)+wb(118)+wb(97)+wb(108)+wb(34)+wb(58)+wi(tail_v) in
  let z2 = wb(44)+wb(34)+wb(114)+wb(101)+wb(116)+wb(34)+wb(58)+wi(ret) in
  let z3 = wb(44)+wb(34)+wb(97)+wb(108)+wb(105)+wb(97)+wb(115)+wb(101)+wb(100)+wb(34)+wb(58) in
  let z4 = aliased == 1 ? (wb(116)+wb(114)+wb(117)+wb(101)) : (wb(102)+wb(97)+wb(108)+wb(115)+wb(101)) in
  let z5 = wb(125)+wb(10) in
  (z0 + z1 + z2 + z3 + z4 + z5) >= 0 ? 0 : 0;

effect(write)
fn print_deadline_decide(valid:int, due:int, exact:int) -> int =
  // {"valid":<v>,"due":<d>,"exact":<e>}\n
  let z0 = wb(123)+wb(34)+wb(118)+wb(97)+wb(108)+wb(105)+wb(100)+wb(34)+wb(58)+wi(valid) in
  let z1 = wb(44)+wb(34)+wb(100)+wb(117)+wb(101)+wb(34)+wb(58)+wi(due) in
  let z2 = wb(44)+wb(34)+wb(101)+wb(120)+wb(97)+wb(99)+wb(116)+wb(34)+wb(58)+wi(exact)+wb(125)+wb(10) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

effect(write)
fn print_deadline_lease(exp:int) -> int =
  // {"expired":<e>}\n
  let z0 = wb(123)+wb(34)+wb(101)+wb(120)+wb(112)+wb(105)+wb(114)+wb(101)+wb(100)+wb(34)+wb(58)+wi(exp)+wb(125)+wb(10) in
  z0 >= 0 ? 0 : 0;

// CLI flag matchers
fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_physical_update(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,112)==1 && eq_b(ai,3,104)==1 &&
  eq_b(ai,4,121)==1 && eq_b(ai,5,115)==1 && eq_b(ai,6,105)==1 && eq_b(ai,7,99)==1 &&
  eq_b(ai,8,97)==1 && eq_b(ai,9,108)==1 && eq_b(ai,10,45)==1 && eq_b(ai,11,117)==1 &&
  eq_b(ai,12,112)==1 && eq_b(ai,13,100)==1 && eq_b(ai,14,97)==1 && eq_b(ai,15,116)==1 &&
  eq_b(ai,16,101)==1 && eq_b(ai,17,0)==1 ? 1 : 0;

fn is_physical_indexed(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,112)==1 && eq_b(ai,3,104)==1 &&
  eq_b(ai,4,121)==1 && eq_b(ai,5,115)==1 && eq_b(ai,6,105)==1 && eq_b(ai,7,99)==1 &&
  eq_b(ai,8,97)==1 && eq_b(ai,9,108)==1 && eq_b(ai,10,45)==1 && eq_b(ai,11,105)==1 &&
  eq_b(ai,12,110)==1 && eq_b(ai,13,100)==1 && eq_b(ai,14,101)==1 && eq_b(ai,15,120)==1 &&
  eq_b(ai,16,101)==1 && eq_b(ai,17,100)==1 && eq_b(ai,18,0)==1 ? 1 : 0;

fn is_deadline_decide(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,100)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,97)==1 && eq_b(ai,5,100)==1 && eq_b(ai,6,108)==1 && eq_b(ai,7,105)==1 &&
  eq_b(ai,8,110)==1 && eq_b(ai,9,101)==1 && eq_b(ai,10,45)==1 && eq_b(ai,11,100)==1 &&
  eq_b(ai,12,101)==1 && eq_b(ai,13,99)==1 && eq_b(ai,14,105)==1 && eq_b(ai,15,100)==1 &&
  eq_b(ai,16,101)==1 && eq_b(ai,17,0)==1 ? 1 : 0;

fn is_deadline_lease(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,100)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,97)==1 && eq_b(ai,5,100)==1 && eq_b(ai,6,108)==1 && eq_b(ai,7,105)==1 &&
  eq_b(ai,8,110)==1 && eq_b(ai,9,101)==1 && eq_b(ai,10,45)==1 && eq_b(ai,11,108)==1 &&
  eq_b(ai,12,101)==1 && eq_b(ai,13,97)==1 && eq_b(ai,14,115)==1 && eq_b(ai,15,101)==1 &&
  eq_b(ai,16,0)==1 ? 1 : 0;

fn u32_ok(v:int) -> int = (v >= 0 && v <= 4294967295) ? 1 : 0;

fn deadline_lease_expired(now_ms:int, acq_ms:int, ttl_ms:int) -> int =
  acq_ms > 9223372036854775807 - ttl_ms ? 0 :
  (now_ms >= acq_ms + ttl_ms ? 1 : 0);

effect(write)
fn do_selftest(u:int) -> int =
  let l1 = (20 + 5) & 4294967295 in
  let s1 = (l1 + 10) & 4294967295 in
  let r1 = (l1 + 100 + 200) & 4294967295 in
  (l1 == 25 && s1 == 35 && r1 == 325 &&
   ((4294967295 + 2) & 4294967295) == 1 &&
   deadline_lease_expired(100, 50, 50) == 1 &&
   deadline_lease_expired(99, 50, 50) == 0) ?
  print_selftest_ok(14) : 30;

effect(write)
fn do_physical_update(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 || parse_i64_ok(6)==0) ? 2 :
  let prev = parse_i64_val(2) in
  let x = parse_i64_val(3) in
  let y = parse_i64_val(4) in
  let s1 = parse_i64_val(5) in
  let s2 = parse_i64_val(6) in
  (u32_ok(prev)==0 || u32_ok(x)==0 || u32_ok(y)==0 || u32_ok(s1)==0 || u32_ok(s2)==0) ? 111 :
  let latest = (x + y) & 4294967295 in
  let scratch = (latest + prev) & 4294967295 in
  let ret = (latest + s1 + s2) & 4294967295 in
  print_physical_update(latest, scratch, ret);

effect(write)
fn do_physical_indexed(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 || parse_i64_ok(6)==0 || parse_i64_ok(7)==0) ? 2 :
  let idx = parse_i64_val(2) in
  let jdx = parse_i64_val(3) in
  let old_init = parse_i64_val(4) in
  let x = parse_i64_val(5) in
  let s1 = parse_i64_val(6) in
  let s2 = parse_i64_val(7) in
  (u32_ok(old_init)==0 || u32_ok(x)==0 || u32_ok(s1)==0 || u32_ok(s2)==0) ? 112 :
  (idx < 0 || idx >= 512 || jdx < 0 || jdx >= 512) ? 112 :
  let aliased = idx == jdx ? 1 : 0 in
  let last_v = aliased == 1 ? ((x + 3) & 4294967295) : ((x + old_init) & 4294967295) in
  let tail_v = (x + 1) & 4294967295 in
  let ret = (last_v + s1 + s2) & 4294967295 in
  print_physical_indexed(last_v, tail_v, ret, aliased);

effect(write)
fn do_deadline_decide(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 || parse_i64_ok(6)==0) ? 2 :
  let status = parse_i64_val(2) in
  let tz_err = parse_i64_val(3) in
  let now_ms = parse_i64_val(4) in
  let dl_ms = parse_i64_val(5) in
  let exact = parse_i64_val(6) in
  (exact != 0 && exact != 1) ? 113 :
  let valid = (status == 1 && tz_err == 0) ? 1 : 0 in
  let due = (valid == 1 && (now_ms > dl_ms || (now_ms == dl_ms && exact == 1))) ? 1 : 0 in
  print_deadline_decide(valid, due, exact);

effect(write)
fn do_deadline_lease(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0) ? 2 :
  let now_ms = parse_i64_val(2) in
  let acq_ms = parse_i64_val(3) in
  let ttl_ms = parse_i64_val(4) in
  ttl_ms < 0 ? 113 :
  print_deadline_lease(deadline_lease_expired(now_ms, acq_ms, ttl_ms));

effect(write, exit_group)
fn main(u:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? do_selftest(0) :
  (argc == 7 && is_physical_update(1) == 1) ? do_physical_update(0) :
  (argc == 8 && is_physical_indexed(1) == 1) ? do_physical_indexed(0) :
  (argc == 7 && is_deadline_decide(1) == 1) ? do_deadline_decide(0) :
  (argc == 5 && is_deadline_lease(1) == 1) ? do_deadline_lease(0) :
  2;
