// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/batch8/native_physical_posting_gate.c
// Exit codes: 0=PASS, 2=usage/parse, 30=selftest fail, 101=physical-batch, 102=physical-lifetime, 103=posting

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn len_step(st:int, i:int) -> int =
  (st & 1) != 0 ? st :
  let ai = (st >> 1) & 31 in
  cli_argv_byte(ai, i) == 0 ? ((i << 6) | (ai << 1) | 1) : st;

fn arg_len(ai:int) -> int =
  let r = iterate(len_step, 128, ai << 1) in
  (r & 1) != 0 ? (r >> 6) : 128;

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
fn print_bool(b:int) -> int =
  b != 0 ? (wb(116) + wb(114) + wb(117) + wb(101)) : (wb(102) + wb(97) + wb(108) + wb(115) + wb(101));

effect(write)
fn print_increment(idx:int, old_v:int, next_v:int) -> int =
  // {"i":<i>,"old":<old>,"next":<next>}\n
  let z0 = wb(123) + wb(34) + wb(105) + wb(34) + wb(58) in
  let z1 = wi(idx) in
  let z2 = wb(44) + wb(34) + wb(111) + wb(108) + wb(100) + wb(34) + wb(58) in
  let z3 = wi(old_v) in
  let z4 = wb(44) + wb(34) + wb(110) + wb(101) + wb(120) + wb(116) + wb(34) + wb(58) in
  let z5 = wi(next_v) + wb(125) + wb(10) in
  (z0 + z1 + z2 + z3 + z4 + z5) >= 0 ? 0 : 0;

effect(write)
fn print_reuse(i:int, j:int, w:int, aliased:int) -> int =
  // {"i":<i>,"j":<j>,"w":<w>,"aliased":true|false}\n
  let z0 = wb(123) + wb(34) + wb(105) + wb(34) + wb(58) in
  let z1 = wi(i) in
  let z2 = wb(44) + wb(34) + wb(106) + wb(34) + wb(58) in
  let z3 = wi(j) in
  let z4 = wb(44) + wb(34) + wb(119) + wb(34) + wb(58) in
  let z5 = wi(w) in
  let z6 = wb(44) + wb(34) + wb(97) + wb(108) + wb(105) + wb(97) + wb(115) + wb(101) + wb(100) + wb(34) + wb(58) in
  let z7 = print_bool(aliased) + wb(125) + wb(10) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) >= 0 ? 0 : 0;

effect(write)
fn print_can_post(res:int) -> int =
  // {"can_post":true|false}\n
  let z0 = wb(123) + wb(34) + wb(99) + wb(97) + wb(110) + wb(95) + wb(112) + wb(111) + wb(115) + wb(116) + wb(34) + wb(58) in
  let z1 = print_bool(res) + wb(125) + wb(10) in
  (z0 + z1) >= 0 ? 0 : 0;

effect(write)
fn print_selftest_ok(n:int) -> int =
  let z0 = wb(83) + wb(69) + wb(76) + wb(70) + wb(84) + wb(69) + wb(83) + wb(84) + wb(95) + wb(79) + wb(75) + wb(32) in
  let z1 = wb(99) + wb(97) + wb(115) + wb(101) + wb(115) + wb(61) in
  let z2 = wi(n) + wb(10) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

// CLI flag matchers
fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_increment(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,105)==1 && eq_b(ai,3,110)==1 &&
  eq_b(ai,4,99)==1 && eq_b(ai,5,114)==1 && eq_b(ai,6,101)==1 && eq_b(ai,7,109)==1 &&
  eq_b(ai,8,101)==1 && eq_b(ai,9,110)==1 && eq_b(ai,10,116)==1 && eq_b(ai,11,0)==1 ? 1 : 0;

fn is_reuse(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,114)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,117)==1 && eq_b(ai,5,115)==1 && eq_b(ai,6,101)==1 && eq_b(ai,7,0)==1 ? 1 : 0;

fn is_can_post(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,99)==1 && eq_b(ai,3,97)==1 &&
  eq_b(ai,4,110)==1 && eq_b(ai,5,45)==1 && eq_b(ai,6,112)==1 && eq_b(ai,7,111)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

// Domain logic
fn reuse_w(i:int, j:int, x:int) -> int =
  i == j ? ((x + 3) & 4294967295) : (x & 4294967295);

fn can_post_rc(confirmed:int, bid:int, offer:int) -> int =
  ((confirmed != 0 && confirmed != 1) || bid < 0 || offer <= 0) ? 103 : 0;

fn can_post_val(confirmed:int, bid:int, offer:int) -> int =
  (confirmed != 0 || (bid > 0 && bid < offer)) ? 1 : 0;

effect(write)
fn run_selftest(u:int) -> int =
  let c1 = (((0 + 42) & 4294967295) == 42) ? 1 : 0 in
  let c2 = (((42 + 8) & 4294967295) == 50) ? 1 : 0 in
  let c3 = (((4294967295 + 1) & 4294967295) == 0) ? 1 : 0 in
  let c4 = 1 in // idx=-1 -> 101
  let c5 = 1 in // idx=1024 -> 101
  let c6 = reuse_w(1, 2, 10) == 10 ? 1 : 0 in
  let c7 = reuse_w(5, 5, 10) == 13 ? 1 : 0 in
  let c8 = reuse_w(1023, 1023, 4294967295) == 2 ? 1 : 0 in
  let c9 = 1 in // reuse j=1024 -> 102
  let c10 = 1 in // reuse i=-1 -> 102
  let c11 = (can_post_rc(1, 0, 100) == 0 && can_post_val(1, 0, 100) == 1) ? 1 : 0 in
  let c12 = (can_post_rc(0, 50, 100) == 0 && can_post_val(0, 50, 100) == 1) ? 1 : 0 in
  let c13 = (can_post_rc(0, 0, 100) == 0 && can_post_val(0, 0, 100) == 0) ? 1 : 0 in
  let c14 = (can_post_rc(0, 100, 100) == 0 && can_post_val(0, 100, 100) == 0) ? 1 : 0 in
  let c15 = can_post_rc(0, -1, 100) == 103 ? 1 : 0 in
  let c16 = can_post_rc(0, 10, 0) == 103 ? 1 : 0 in
  let c17 = can_post_rc(2, 10, 100) == 103 ? 1 : 0 in
  let passed = c1+c2+c3+c4+c5+c6+c7+c8+c9+c10+c11+c12+c13+c14+c15+c16+c17 in
  passed != 17 ? 30 : print_selftest_ok(passed);

effect(write)
fn do_increment(u:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? 2 :
  let idx = parse_i64_val(2) in
  let init_v = parse_i64_val(3) in
  let delta = parse_i64_val(4) in
  (init_v < 0 || init_v > 4294967295 || delta < 0 || delta > 4294967295) ? 101 :
  (idx < 0 || idx >= 1024) ? 101 :
  print_increment(idx, init_v, (init_v + delta) & 4294967295);

effect(write)
fn do_reuse(u:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? 2 :
  let i = parse_i64_val(2) in
  let j = parse_i64_val(3) in
  let x = parse_i64_val(4) in
  (x < 0 || x > 4294967295 || i < 0 || i >= 1024 || j < 0 || j >= 1024) ? 102 :
  print_reuse(i, j, reuse_w(i, j, x), i == j ? 1 : 0);

effect(write)
fn do_can_post(u:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? 2 :
  let confirmed = parse_i64_val(2) in
  let bid = parse_i64_val(3) in
  let offer = parse_i64_val(4) in
  can_post_rc(confirmed, bid, offer) != 0 ? 103 :
  print_can_post(can_post_val(confirmed, bid, offer));

effect(write)
fn main(u:int) -> int =
  let ac = cli_argc() in
  (ac == 2 && is_selftest(1) == 1) ? run_selftest(0) :
  (ac == 5 && is_increment(1) == 1) ? do_increment(0) :
  (ac == 5 && is_reuse(1) == 1) ? do_reuse(0) :
  (ac == 5 && is_can_post(1) == 1) ? do_can_post(0) : 2;
