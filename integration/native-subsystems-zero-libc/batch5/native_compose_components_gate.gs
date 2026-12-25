effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

fn d1_ok(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in
  c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);

fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d1_ok(ai, pos + 1) in r1 != 2 ? r1 :
   (let r2 = d1_ok(ai, pos + 2) in r2 != 2 ? r2 :
    (let r3 = d1_ok(ai, pos + 3) in r3 != 2 ? r3 :
     d1_ok(ai, pos + 4))));

fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d5_ok(ai, pos + 5) in r1 != 2 ? r1 :
   (let r2 = d5_ok(ai, pos + 10) in r2 != 2 ? r2 :
    (let r3 = d5_ok(ai, pos + 15) in r3 == 1 ? 1 :
     (r3 == 2 && cli_argv_byte(ai, pos + 20) == 0 ? 1 : 0))));

fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0));

fn d5_acc(ai:int, pos:int, acc:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in c0 == 0 ? acc :
  (let a0 = acc * 10 + (c0 - 48) in
   let c1 = cli_argv_byte(ai, pos + 1) in c1 == 0 ? a0 :
   (let a1 = a0 * 10 + (c1 - 48) in
    let c2 = cli_argv_byte(ai, pos + 2) in c2 == 0 ? a1 :
    (let a2 = a1 * 10 + (c2 - 48) in
     let c3 = cli_argv_byte(ai, pos + 3) in c3 == 0 ? a2 :
     (let a3 = a2 * 10 + (c3 - 48) in
      let c4 = cli_argv_byte(ai, pos + 4) in c4 == 0 ? a3 :
      a3 * 10 + (c4 - 48)))));

fn d20_acc(ai:int, pos:int) -> int =
  let a0 = d5_acc(ai, pos, 0) in
  d5_ok(ai, pos) == 1 ? a0 :
  (let a1 = d5_acc(ai, pos + 5, a0) in
   d5_ok(ai, pos + 5) == 1 ? a1 :
   (let a2 = d5_acc(ai, pos + 10, a1) in
    d5_ok(ai, pos + 10) == 1 ? a2 :
    d5_acc(ai, pos + 15, a2)));

fn parse_i64_val(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - d20_acc(ai, 1)) : d20_acc(ai, 0);

effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27426364816979314, 7) in
  let w2 = put_u56(1, 14137668223202163, 7) in
  let w3 = put_u56(1, 30515164531010608, 7) in
  let w4 = put_u56(1, 2952395854341221, 7) in
  w0 + w1 + w2 + w3 + w4;

effect(write)
fn put_ld(d:int) -> int =
  let w0 = put_u56(1, 28547047463068283, 7) in
  let w1 = put_u56(1, 32488787890429796, 7) in
  let w2 = put_u56(1, 14882, 2) in
  w0 + w1 + w2;

effect(write)
fn put_av(d:int) -> int =
  let w0 = put_u56(1, 30515164803572347, 7) in
  let w1 = put_u56(1, 63919404900961, 6) in
  w0 + w1;

effect(write)
fn put_res(d:int) -> int =
  let w0 = put_u56(1, 32199693642637868, 7) in
  let w1 = put_u56(1, 975332726, 4) in
  w0 + w1;

effect(write)
fn put_bal(d:int) -> int =
  let w0 = put_u56(1, 31069365556355707, 7) in
  let w1 = put_u56(1, 975332707, 4) in
  w0 + w1;

effect(write)
fn put_wd(d:int) -> int =
  let w0 = put_u56(1, 28262346865975852, 7) in
  let w1 = put_u56(1, 63919556616562, 6) in
  w0 + w1;

effect(write)
fn put_cons_nl(d:int) -> int =
  let w0 = put_u56(1, 28555890800140844, 7) in
  let w1 = put_u56(1, 32715016686106226, 7) in
  let w2 = put_u56(1, 45053474162, 5) in
  w0 + w1 + w2;

effect(write)
fn put_cb_nl(d:int) -> int =
  put_u56(1, 2685, 2);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_escrow(ai:int) -> int =
  ((eq_u56(ai, 0, 31369493878222125, 7) == 1) && (eq_u56(ai, 7, 12784448767274359, 7) == 1) && (eq_u56(ai, 14, 1818322276, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;

fn is_treasury(ai:int) -> int =
  ((eq_u56(ai, 0, 32476710661532973, 7) == 1) && (eq_u56(ai, 7, 30518462115312245, 7) == 1) && (eq_u56(ai, 14, 435744236399, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;

fn is_withdraw(ai:int) -> int =
  ((eq_u56(ai, 0, 28548185395244333, 7) == 1) && (eq_u56(ai, 7, 28262346865978740, 7) == 1) && (eq_u56(ai, 14, 7823730, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;

fn is_topup(ai:int) -> int =
  ((eq_u56(ai, 0, 28548185395244333, 7) == 1) && (eq_u56(ai, 7, 32982533204618612, 7) == 1) && (eq_u56(ai, 14, 112, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;

effect(write)
fn put_u_d1(fd:int, v:int, p:int) -> int =
  v >= p ? sys_write_byte(fd, 48 + ((v / p) % 10)) : 0;

effect(write)
fn put_u_pos(fd:int, v:int) -> int =
  let w0 = put_u_d1(fd, v, 1000000000000000000) in
  let w1 = put_u_d1(fd, v, 100000000000000000) in
  let w2 = put_u_d1(fd, v, 10000000000000000) in
  let w3 = put_u_d1(fd, v, 1000000000000000) in
  let w4 = put_u_d1(fd, v, 100000000000000) in
  let w5 = put_u_d1(fd, v, 10000000000000) in
  let w6 = put_u_d1(fd, v, 1000000000000) in
  let w7 = put_u_d1(fd, v, 100000000000) in
  let w8 = put_u_d1(fd, v, 10000000000) in
  let w9 = put_u_d1(fd, v, 1000000000) in
  let w10 = put_u_d1(fd, v, 100000000) in
  let w11 = put_u_d1(fd, v, 10000000) in
  let w12 = put_u_d1(fd, v, 1000000) in
  let w13 = put_u_d1(fd, v, 100000) in
  let w14 = put_u_d1(fd, v, 10000) in
  let w15 = put_u_d1(fd, v, 1000) in
  let w16 = put_u_d1(fd, v, 100) in
  let w17 = put_u_d1(fd, v, 10) in
  let w18 = sys_write_byte(fd, 48 + (v % 10)) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18;

effect(write)
fn put_i64(fd:int, v:int) -> int =
  v == 0 ? sys_write_byte(fd, 48) : put_u_pos(fd, v);

fn add_ovf_pos(a:int, b:int) -> int = a > (9223372036854775807 - b) ? 1 : 0;

effect(write, exit_group)
fn cmd_escrow(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? sys_exit(2) :
  (let f = parse_i64_val(2) in
   let l = parse_i64_val(3) in
   let a = parse_i64_val(4) in
   (f < 0 || l < 0 || a < 0 || add_ovf_pos(l, a) == 1) ? sys_exit(71) :
   (let w0 = put_ld(0) in
    let w1 = put_i64(1, l + a) in
    let w2 = put_cb_nl(0) in
    sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_treasury(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? sys_exit(2) :
  (let av = parse_i64_val(2) in
   let r = parse_i64_val(3) in
   let a = parse_i64_val(4) in
   (av < 0 || r < 0 || a < 0 || av < a || add_ovf_pos(r, a) == 1) ? sys_exit(72) :
   (let w0 = put_av(0) in
    let w1 = put_i64(1, av - a) in
    let w2 = put_res(0) in
    let w3 = put_i64(1, r + a) in
    let w4 = put_cons_nl(0) in
    sys_exit((w0 + w1 + w2 + w3 + w4) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_withdraw(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? sys_exit(2) :
  (let bal = parse_i64_val(2) in
   let wd = parse_i64_val(3) in
   let a = parse_i64_val(4) in
   (bal < 0 || wd < 0 || a < 0 || bal < a || add_ovf_pos(wd, a) == 1) ? sys_exit(73) :
   (let w0 = put_bal(0) in
    let w1 = put_i64(1, bal - a) in
    let w2 = put_wd(0) in
    let w3 = put_i64(1, wd + a) in
    let w4 = put_cons_nl(0) in
    sys_exit((w0 + w1 + w2 + w3 + w4) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_topup(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0) ? sys_exit(2) :
  (let bal = parse_i64_val(2) in
   let a = parse_i64_val(3) in
   (bal < 0 || a < 0 || add_ovf_pos(bal, a) == 1) ? sys_exit(74) :
   (let w0 = put_bal(0) in
    let w1 = put_i64(1, bal + a) in
    let w2 = put_cb_nl(0) in
    sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn batch5_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 5 && is_escrow(1) == 1) ? cmd_escrow(0) :
   ((argc == 5 && is_treasury(1) == 1) ? cmd_treasury(0) :
    ((argc == 5 && is_withdraw(1) == 1) ? cmd_withdraw(0) :
     ((argc == 4 && is_topup(1) == 1) ? cmd_topup(0) :
      sys_exit(2)))));
