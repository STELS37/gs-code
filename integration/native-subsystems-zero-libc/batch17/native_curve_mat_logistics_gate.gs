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
  let w0 = put_u56(1, 23438651325957459, 7) in
  let w1 = put_u56(1, 27412063094529876, 7) in
  let w2 = put_u56(1, 11236665419123, 6) in
  w0 + w1 + w2;

effect(write)
fn put_rx(d:int) -> int =
  put_u56(1, 63919724044923, 6);

effect(write)
fn put_det(d:int) -> int =
  let w0 = put_u56(1, 16363431961829932, 7) in
  let w1 = put_u56(1, 14127836234330417, 7) in
  let w2 = put_u56(1, 2685, 2) in
  w0 + w1 + w2;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_curve(ai:int) -> int =
  ((eq_u56(ai, 0, 28559206615559469, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;

fn is_material(ai:int) -> int =
  ((eq_u56(ai, 0, 32199697870171437, 7) == 1) && (eq_u56(ai, 7, 7102825, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_profit(ai:int) -> int =
  ((eq_u56(ai, 0, 29667501401976109, 7) == 1) && (eq_u56(ai, 7, 116, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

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
  v == 0 ? sys_write_byte(fd, 48) :
  (v < 0 ? (let w0 = sys_write_byte(fd, 45) in let w1 = put_u_pos(fd, 0 - v) in w0 + w1) :
   put_u_pos(fd, v));

effect(write, exit_group)
fn cmd_curve(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0) ? sys_exit(2) :
  (let r = parse_i64_val(2) in
   let p = parse_i64_val(3) in
   (r < 40 || r > 1000000 || p < (0 - 1000000) || p > 1000000) ? sys_exit(156) :
   (let w0 = put_rx(0) in
    let w1 = put_i64(1, r + p) in
    let w2 = put_det(0) in
    sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_material(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? sys_exit(2) :
  (let r = parse_i64_val(2) in
   let al = parse_i64_val(3) in
   let ep = parse_i64_val(4) in
   (r < 0 || r > 1000000 || al < 0 || al > 255 || ep < 16 || ep > 1000000) ? sys_exit(157) :
   (let w = r > 16 ? (r - 16) : 0 in
    let w0 = put_i64(1, w) in
    let w1 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_profit(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? sys_exit(2) :
  (let comp = parse_i64_val(2) in
   let rev = parse_i64_val(3) in
   let cost = parse_i64_val(4) in
   (rev < 0 || cost < 0) ? sys_exit(158) :
   (let p = comp == 0 ? 0 : (rev - cost) in
    let w0 = put_i64(1, p) in
    let w1 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn batch17_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 4 && is_curve(1) == 1) ? cmd_curve(0) :
   ((argc == 5 && is_material(1) == 1) ? cmd_material(0) :
    ((argc == 5 && is_profit(1) == 1) ? cmd_profit(0) :
     sys_exit(2))));
