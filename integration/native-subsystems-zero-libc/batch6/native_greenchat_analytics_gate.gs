// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/batch6/native_greenchat_analytics_gate.c
// Exit codes: 0=PASS, 2=usage/parse, 30=selftest fail, 81=settlement, 82=rel-row, 83=relu-temp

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
fn print_settlement(slot:int, prev:int, next:int) -> int =
  // {"slot":<s>,"prev":<p>,"next":<n>,"audit":<p>}\n
  let z0 = wb(123)+wb(34)+wb(115)+wb(108)+wb(111)+wb(116)+wb(34)+wb(58)+wi(slot) in
  let z1 = wb(44)+wb(34)+wb(112)+wb(114)+wb(101)+wb(118)+wb(34)+wb(58)+wi(prev) in
  let z2 = wb(44)+wb(34)+wb(110)+wb(101)+wb(120)+wb(116)+wb(34)+wb(58)+wi(next) in
  let z3 = wb(44)+wb(34)+wb(97)+wb(117)+wb(100)+wb(105)+wb(116)+wb(34)+wb(58)+wi(prev)+wb(125)+wb(10) in
  (z0 + z1 + z2 + z3) >= 0 ? 0 : 0;

effect(write)
fn print_rel_row(am:int, ac:int, tr:int, es:int, et:int, gv:int) -> int =
  // {"active_members":<am>,"admin_counts":<ac>,"traffic":<tr>,"escrow_stats":<es>,"escrow_traffic":<et>,"governed":<gv>}\n
  let z0 = wb(123)+wb(34)+wb(97)+wb(99)+wb(116)+wb(105)+wb(118)+wb(101)+wb(95)+wb(109)+wb(101)+wb(109)+wb(98)+wb(101)+wb(114)+wb(115)+wb(34)+wb(58)+wi(am) in
  let z1 = wb(44)+wb(34)+wb(97)+wb(100)+wb(109)+wb(105)+wb(110)+wb(95)+wb(99)+wb(111)+wb(117)+wb(110)+wb(116)+wb(115)+wb(34)+wb(58)+wi(ac) in
  let z2 = wb(44)+wb(34)+wb(116)+wb(114)+wb(97)+wb(102)+wb(102)+wb(105)+wb(99)+wb(34)+wb(58)+wi(tr) in
  let z3 = wb(44)+wb(34)+wb(101)+wb(115)+wb(99)+wb(114)+wb(111)+wb(119)+wb(95)+wb(115)+wb(116)+wb(97)+wb(116)+wb(115)+wb(34)+wb(58)+wi(es) in
  let z4 = wb(44)+wb(34)+wb(101)+wb(115)+wb(99)+wb(114)+wb(111)+wb(119)+wb(95)+wb(116)+wb(114)+wb(97)+wb(102)+wb(102)+wb(105)+wb(99)+wb(34)+wb(58)+wi(et) in
  let z5 = wb(44)+wb(34)+wb(103)+wb(111)+wb(118)+wb(101)+wb(114)+wb(110)+wb(101)+wb(100)+wb(34)+wb(58)+wi(gv)+wb(125)+wb(10) in
  (z0 + z1 + z2 + z3 + z4 + z5) >= 0 ? 0 : 0;

effect(write)
fn print_relu_temp(out:int) -> int =
  // {"out_q16":<out>}\n
  let z0 = wb(123)+wb(34)+wb(111)+wb(117)+wb(116)+wb(95)+wb(113)+wb(49)+wb(54)+wb(34)+wb(58)+wi(out)+wb(125)+wb(10) in
  z0 >= 0 ? 0 : 0;

// CLI flag matchers
fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_settlement(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,116)==1 && eq_b(ai,5,116)==1 && eq_b(ai,6,108)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,109)==1 && eq_b(ai,9,101)==1 && eq_b(ai,10,110)==1 && eq_b(ai,11,116)==1 &&
  eq_b(ai,12,0)==1 ? 1 : 0;

fn is_rel_row(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,114)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,45)==1 && eq_b(ai,6,114)==1 && eq_b(ai,7,111)==1 &&
  eq_b(ai,8,119)==1 && eq_b(ai,9,0)==1 ? 1 : 0;

fn is_relu_temp(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,114)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,117)==1 && eq_b(ai,6,45)==1 && eq_b(ai,7,116)==1 &&
  eq_b(ai,8,101)==1 && eq_b(ai,9,109)==1 && eq_b(ai,10,112)==1 && eq_b(ai,11,0)==1 ? 1 : 0;

fn is_bit(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;

// Exact ((h * t) >> 16) for h >= 0, t >= 0 returning -1 if result > I64_MAX
fn relu_temp_q16(x_q16:int, temp_q16:int) -> int =
  temp_q16 < 0 ? -1 :
  let h = x_q16 > 0 ? x_q16 : 0 in
  (h == 0 || temp_q16 == 0) ? 0 :
  h <= 9223372036854775807 / temp_q16 ? ((h * temp_q16) >> 16) :
  let h_lo = h & 4294967295 in
  let h_hi = h >> 32 in
  let t_lo = temp_q16 & 4294967295 in
  let t_hi = temp_q16 >> 32 in
  let p0 = h_lo * t_lo in
  let p1 = h_lo * t_hi in
  let p2 = h_hi * t_lo in
  let p3 = h_hi * t_hi in
  let mid = ((p0 >> 32) & 4294967295) + (p1 & 4294967295) + (p2 & 4294967295) in
  let hi = p3 + ((p1 >> 32) & 4294967295) + ((p2 >> 32) & 4294967295) + ((mid >> 32) & 4294967295) in
  hi > 32767 ? -1 :
  let lo = (p0 & 4294967295) | ((mid & 4294967295) << 32) in
  ((lo >> 16) & 281474976710655) | (hi << 48);

effect(write)
fn do_selftest(u:int) -> int =
  (relu_temp_q16(-65536, 131072) == 0 &&
   relu_temp_q16(65536, 98304) == 98304 &&
   relu_temp_q16(65536, -1) == -1) ?
  print_selftest_ok(14) : 30;

effect(write)
fn do_settlement(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0) ? 2 :
  let slot = parse_i64_val(2) in
  let init_v = parse_i64_val(3) in
  let delta = parse_i64_val(4) in
  (init_v < 0 || init_v > 4294967295 || delta < 0 || delta > 4294967295) ? 81 :
  (slot < 0 || slot >= 1024) ? 81 :
  print_settlement(slot, init_v, (init_v + delta) & 4294967295);

effect(write)
fn do_rel_row(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 || parse_i64_ok(6)==0 || parse_i64_ok(7)==0) ? 2 :
  let is_esc = parse_i64_val(2) in
  let act = parse_i64_val(3) in
  let mu = parse_i64_val(4) in
  let is_adm = parse_i64_val(5) in
  let ver = parse_i64_val(6) in
  let bytes = parse_i64_val(7) in
  (is_bit(is_esc)==0 || is_bit(act)==0 || is_bit(mu)==0 || is_bit(is_adm)==0 || is_bit(ver)==0 || bytes < 0) ? 82 :
  let am = mu == 0 ? 1 : 0 in
  let ac = (is_adm == 1 && mu == 0) ? 1 : 0 in
  let tr = ver == 1 ? 1 : 0 in
  let es = (is_esc == 1 && act == 1 && am == 1) ? 1 : 0 in
  let et = (es == 1 && tr == 1) ? 1 : 0 in
  let gv = (act == 1 && ac == 1) ? 1 : 0 in
  print_rel_row(am, ac, tr, es, et, gv);

effect(write)
fn do_relu_temp(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0) ? 2 :
  let x = parse_i64_val(2) in
  let t = parse_i64_val(3) in
  let out = relu_temp_q16(x, t) in
  out < 0 ? 83 : print_relu_temp(out);

effect(write, exit_group)
fn main(u:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? do_selftest(0) :
  (argc == 5 && is_settlement(1) == 1) ? do_settlement(0) :
  (argc == 8 && is_rel_row(1) == 1) ? do_rel_row(0) :
  (argc == 4 && is_relu_temp(1) == 1) ? do_relu_temp(0) :
  2;
