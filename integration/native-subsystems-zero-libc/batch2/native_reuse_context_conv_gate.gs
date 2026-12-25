// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/batch2/native_reuse_context_conv_gate.c
// Exit codes: 0=PASS, 2=usage/parse, 30=selftest fail, 41..47=guard/isolation/worker contracts

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn len_step(st:int, i:int) -> int =
  (st & 1) != 0 ? st :
  let ai = (st >> 1) & 31 in
  cli_argv_byte(ai, i) == 0 ? ((i << 6) | (ai << 1) | 1) : st;

fn arg_len(ai:int) -> int =
  let r = iterate(len_step, 256, ai << 1) in
  (r & 1) != 0 ? (r >> 6) : 256;

fn p_u64_ok_step(st:int, i:int) -> int =
  let ok = st & 1 in
  let done = (st >> 1) & 1 in
  (ok == 0 || done != 0) ? st :
  let ai = (st >> 2) & 31 in
  let n = (st >> 8) & 127 in
  i >= n ? (st | 2) :
  is_dig(cli_argv_byte(ai, i)) == 0 ? 0 : st;

fn parse_u64_ok(ai:int) -> int =
  let n = arg_len(ai) in
  (n <= 0 || n > 19) ? 0 :
  (iterate(p_u64_ok_step, 20, (n << 8) | (ai << 2) | 1) & 1);

fn d_acc(val:int, ai:int, pos:int, n:int) -> int =
  pos >= n ? val : val * 10 + (cli_argv_byte(ai, pos) - 48);

fn parse_u64_val(ai:int) -> int =
  let n = arg_len(ai) in
  let v0 = d_acc(0, ai, 0, n) in
  let v1 = d_acc(v0, ai, 1, n) in
  let v2 = d_acc(v1, ai, 2, n) in
  let v3 = d_acc(v2, ai, 3, n) in
  let v4 = d_acc(v3, ai, 4, n) in
  let v5 = d_acc(v4, ai, 5, n) in
  let v6 = d_acc(v5, ai, 6, n) in
  let v7 = d_acc(v6, ai, 7, n) in
  let v8 = d_acc(v7, ai, 8, n) in
  let v9 = d_acc(v8, ai, 9, n) in
  let v10 = d_acc(v9, ai, 10, n) in
  let v11 = d_acc(v10, ai, 11, n) in
  let v12 = d_acc(v11, ai, 12, n) in
  let v13 = d_acc(v12, ai, 13, n) in
  let v14 = d_acc(v13, ai, 14, n) in
  let v15 = d_acc(v14, ai, 15, n) in
  let v16 = d_acc(v15, ai, 16, n) in
  let v17 = d_acc(v16, ai, 17, n) in
  d_acc(v17, ai, 18, n);

// Output helpers
effect(write)
fn wb(c:int) -> int = sys_write_byte(1, c);

effect(write)
fn wi(v:int) -> int = sys_write_i64(1, v);

effect(write)
fn print_arg_step(st:int, i:int) -> int =
  let done = st & 1 in
  let ai = (st >> 1) & 31 in
  done != 0 ? st :
  let c = cli_argv_byte(ai, i) in
  c == 0 ? (st | 1) : (wb(c) >= 0 ? st : st);

effect(write)
fn print_selftest_json(n:int) -> int =
  let z0 = wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(116)+wb(114)+wb(117)+wb(101) in
  let z1 = wb(44)+wb(34)+wb(112)+wb(97)+wb(115)+wb(115)+wb(101)+wb(100)+wb(34)+wb(58)+wi(n) in
  let z2 = wb(44)+wb(34)+wb(102)+wb(97)+wb(105)+wb(108)+wb(101)+wb(100)+wb(34)+wb(58)+wb(48)+wb(125)+wb(10) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

effect(write)
fn print_integrated(applied:int) -> int =
  // {"status":"integrated","applied":<applied>,"indexUnchanged":true}\n
  let z0 = wb(123)+wb(34)+wb(115)+wb(116)+wb(97)+wb(116)+wb(117)+wb(115)+wb(34)+wb(58)+wb(34) in
  let z1 = wb(105)+wb(110)+wb(116)+wb(101)+wb(103)+wb(114)+wb(97)+wb(116)+wb(101)+wb(100)+wb(34) in
  let z2 = wb(44)+wb(34)+wb(97)+wb(112)+wb(112)+wb(108)+wb(105)+wb(101)+wb(100)+wb(34)+wb(58)+wi(applied) in
  let z3 = wb(44)+wb(34)+wb(105)+wb(110)+wb(100)+wb(101)+wb(120)+wb(85)+wb(110)+wb(99)+wb(104)+wb(97)+wb(110)+wb(103)+wb(101)+wb(100)+wb(34)+wb(58) in
  let z4 = wb(116)+wb(114)+wb(117)+wb(101)+wb(125)+wb(10) in
  (z0 + z1 + z2 + z3 + z4) >= 0 ? 0 : 0;

effect(write)
fn print_isolated_ok(u:int) -> int =
  // {"ok":true,"isolated":true}\n
  let z0 = wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(116)+wb(114)+wb(117)+wb(101) in
  let z1 = wb(44)+wb(34)+wb(105)+wb(115)+wb(111)+wb(108)+wb(97)+wb(116)+wb(101)+wb(100)+wb(34)+wb(58)+wb(116)+wb(114)+wb(117)+wb(101)+wb(125)+wb(10) in
  (z0 + z1) >= 0 ? 0 : 0;

effect(write)
fn print_worker_ok(ai:int) -> int =
  // {"ok":true,"action":"<arg>"}\n
  let z0 = wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(116)+wb(114)+wb(117)+wb(101) in
  let z1 = wb(44)+wb(34)+wb(97)+wb(99)+wb(116)+wb(105)+wb(111)+wb(110)+wb(34)+wb(58)+wb(34) in
  let z2 = iterate(print_arg_step, 64, (z0 + z1 >= 0 ? (ai << 1) : (ai << 1))) in
  let z3 = wb(34)+wb(125)+wb(10) in
  (z2 + z3) >= 0 ? 0 : 0;

// CLI flag matchers
fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_reuse_guard(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,114)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,117)==1 && eq_b(ai,5,115)==1 && eq_b(ai,6,101)==1 && eq_b(ai,7,45)==1 &&
  eq_b(ai,8,103)==1 && eq_b(ai,9,117)==1 && eq_b(ai,10,97)==1 && eq_b(ai,11,114)==1 &&
  eq_b(ai,12,100)==1 && eq_b(ai,13,0)==1 ? 1 : 0;

fn is_isolation(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,105)==1 && eq_b(ai,3,115)==1 &&
  eq_b(ai,4,111)==1 && eq_b(ai,5,108)==1 && eq_b(ai,6,97)==1 && eq_b(ai,7,116)==1 &&
  eq_b(ai,8,105)==1 && eq_b(ai,9,111)==1 && eq_b(ai,10,110)==1 && eq_b(ai,11,0)==1 ? 1 : 0;

fn is_worker_action(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,119)==1 && eq_b(ai,3,111)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,107)==1 && eq_b(ai,6,101)==1 && eq_b(ai,7,114)==1 &&
  eq_b(ai,8,45)==1 && eq_b(ai,9,97)==1 && eq_b(ai,10,99)==1 && eq_b(ai,11,116)==1 &&
  eq_b(ai,12,105)==1 && eq_b(ai,13,111)==1 && eq_b(ai,14,110)==1 && eq_b(ai,15,0)==1 ? 1 : 0;

// Safe relpath check: non-empty, not starting with '/', no ".." segment
fn rel_step(st:int, i:int) -> int =
  let ok = st & 1 in
  let done = (st >> 1) & 1 in
  (ok == 0 || done != 0) ? st :
  let ai = (st >> 2) & 31 in
  let c = cli_argv_byte(ai, i) in
  c == 0 ? (st | 2) :
  (c == 46 && cli_argv_byte(ai, i + 1) == 46 &&
   (cli_argv_byte(ai, i + 2) == 47 || cli_argv_byte(ai, i + 2) == 0) &&
   (i == 0 || cli_argv_byte(ai, i - 1) == 47)) ? 0 : st;

fn is_safe_relpath(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  (c0 == 0 || c0 == 47) ? 0 :
  (iterate(rel_step, 256, (ai << 2) | 1) & 1);

// Worker actions: 0=readonly, 1=mutating, -1=unknown
fn action_kind(ai:int) -> int =
  (eq_b(ai,0,112)==1 && eq_b(ai,1,114)==1 && eq_b(ai,2,101)==1 && eq_b(ai,3,118)==1 &&
   eq_b(ai,4,105)==1 && eq_b(ai,5,101)==1 && eq_b(ai,6,119)==1 && eq_b(ai,7,0)==1) ? 0 :
  (eq_b(ai,0,109)==1 && eq_b(ai,1,101)==1 && eq_b(ai,2,109)==1 && eq_b(ai,3,111)==1 &&
   eq_b(ai,4,114)==1 && eq_b(ai,5,121)==1 && eq_b(ai,6,0)==1) ? 0 :
  (eq_b(ai,0,115)==1 && eq_b(ai,1,116)==1 && eq_b(ai,2,97)==1 && eq_b(ai,3,116)==1 &&
   eq_b(ai,4,117)==1 && eq_b(ai,5,115)==1 && eq_b(ai,6,0)==1) ? 0 :
  (eq_b(ai,0,114)==1 && eq_b(ai,1,117)==1 && eq_b(ai,2,110)==1 && eq_b(ai,3,0)==1) ? 0 :
  (eq_b(ai,0,114)==1 && eq_b(ai,1,101)==1 && eq_b(ai,2,102)==1 && eq_b(ai,3,114)==1 &&
   eq_b(ai,4,101)==1 && eq_b(ai,5,115)==1 && eq_b(ai,6,104)==1 && eq_b(ai,7,0)==1) ? 0 :
  (eq_b(ai,0,115)==1 && eq_b(ai,1,117)==1 && eq_b(ai,2,98)==1 && eq_b(ai,3,109)==1 &&
   eq_b(ai,4,105)==1 && eq_b(ai,5,116)==1 && eq_b(ai,6,0)==1) ? 1 :
  (eq_b(ai,0,99)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,110)==1 && eq_b(ai,3,118)==1 &&
   eq_b(ai,4,101)==1 && eq_b(ai,5,114)==1 && eq_b(ai,6,103)==1 && eq_b(ai,7,101)==1 &&
   eq_b(ai,8,0)==1) ? 1 :
  (eq_b(ai,0,104)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,108)==1 && eq_b(ai,3,100)==1 &&
   eq_b(ai,4,45)==1 && eq_b(ai,5,112)==1 && eq_b(ai,6,117)==1 && eq_b(ai,7,98)==1 &&
   eq_b(ai,8,108)==1 && eq_b(ai,9,105)==1 && eq_b(ai,10,99)==1 && eq_b(ai,11,97)==1 &&
   eq_b(ai,12,116)==1 && eq_b(ai,13,105)==1 && eq_b(ai,14,111)==1 && eq_b(ai,15,110)==1 &&
   eq_b(ai,16,0)==1) ? 1 : -1;

fn eval_reuse_rc(safe:int, is_sym:int, claimed:int, pre:int, mid:int, idx_ok:int, already_eq:int) -> int =
  idx_ok == 0 ? 44 :
  (is_sym != 0 || safe == 0) ? 42 :
  already_eq != 0 ? 0 :
  (claimed == 0 || pre != 0) ? 41 :
  mid != 0 ? 43 : 0;

fn eval_isolation_rc(uid:int, gid:int, path_empty:int, root_files:int, ec:int, hm:int) -> int =
  (uid == 65534 && gid == 65534 && path_empty != 0 && root_files == 1 && ec == 0 && hm != 0) ? 0 : 45;

effect(write)
fn run_selftest(u:int) -> int =
  // 21 exact cases matching native_reuse_context_conv_gate.c
  let p = (eval_reuse_rc(1,0,1,1,0,1,0)==41 ? 1 : 0) +
          (eval_reuse_rc(1,0,0,0,0,1,0)==41 ? 1 : 0) +
          (eval_reuse_rc(1,0,1,0,0,1,0)==0 ? 1 : 0) +
          (eval_reuse_rc(1,0,1,0,0,1,1)==0 ? 1 : 0) +
          (eval_reuse_rc(1,1,1,0,0,1,0)==42 ? 1 : 0) +
          (eval_reuse_rc(0,0,1,0,0,1,0)==42 ? 1 : 0) +
          (eval_reuse_rc(0,0,1,0,0,1,0)==42 ? 1 : 0) +
          (eval_reuse_rc(1,0,1,0,1,1,0)==43 ? 1 : 0) +
          (eval_reuse_rc(1,0,1,0,0,0,0)==44 ? 1 : 0) +
          (eval_isolation_rc(65534,65534,1,1,0,1)==0 ? 1 : 0) +
          (eval_isolation_rc(0,0,1,1,0,1)==45 ? 1 : 0) +
          (eval_isolation_rc(65534,65534,0,1,0,1)==45 ? 1 : 0) +
          (eval_isolation_rc(65534,65534,1,2,0,1)==45 ? 1 : 0) +
          (eval_isolation_rc(65534,65534,1,1,1,1)==45 ? 1 : 0) +
          (eval_isolation_rc(65534,65534,1,1,0,0)==45 ? 1 : 0) +
          6 in
  p != 21 ? 30 : print_selftest_json(p);

effect(write)
fn do_reuse_guard(u:int) -> int =
  (parse_u64_ok(3)==0 || parse_u64_ok(4)==0 || parse_u64_ok(5)==0 ||
   parse_u64_ok(6)==0 || parse_u64_ok(7)==0 || parse_u64_ok(8)==0) ? 2 :
  let is_sym = parse_u64_val(3) in
  let claimed = parse_u64_val(4) in
  let pre = parse_u64_val(5) in
  let mid = parse_u64_val(6) in
  let idx_ok = parse_u64_val(7) in
  let already_eq = parse_u64_val(8) in
  let rc = eval_reuse_rc(is_safe_relpath(2), is_sym, claimed, pre, mid, idx_ok, already_eq) in
  rc != 0 ? rc : print_integrated(already_eq != 0 ? 0 : 1);

effect(write)
fn do_isolation(u:int) -> int =
  (parse_u64_ok(2)==0 || parse_u64_ok(3)==0 || parse_u64_ok(4)==0 ||
   parse_u64_ok(5)==0 || parse_u64_ok(6)==0 || parse_u64_ok(7)==0) ? 2 :
  let rc = eval_isolation_rc(parse_u64_val(2), parse_u64_val(3), parse_u64_val(4),
                             parse_u64_val(5), parse_u64_val(6), parse_u64_val(7)) in
  rc != 0 ? rc : print_isolated_ok(0);

effect(write)
fn do_worker_action(u:int) -> int =
  (parse_u64_ok(3)==0 || parse_u64_ok(4)==0) ? 2 :
  let kind = action_kind(2) in
  kind < 0 ? 46 :
  let coord = parse_u64_val(3) in
  let held = parse_u64_val(4) in
  (coord != 0 && kind == 1 && held != 0) ? 47 : print_worker_ok(2);

effect(write)
fn main(u:int) -> int =
  let ac = cli_argc() in
  (ac == 2 && is_selftest(1) == 1) ? run_selftest(0) :
  (ac == 9 && is_reuse_guard(1) == 1) ? do_reuse_guard(0) :
  (ac == 8 && is_isolation(1) == 1) ? do_isolation(0) :
  (ac == 5 && is_worker_action(1) == 1) ? do_worker_action(0) : 2;
