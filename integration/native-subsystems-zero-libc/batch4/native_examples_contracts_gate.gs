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
fn put_u_d1(fd:int, v:int, p:int) -> int =
  v >= p ? sys_write_byte(fd, 48 + ((v / p) % 10)) : 0;

effect(write)
fn put_u_pos(fd:int, v:int) -> int =
  let w0 = put_u_d1(fd, v, 100000000000000000) in
  let w1 = put_u_d1(fd, v, 10000000000000000) in
  let w2 = put_u_d1(fd, v, 1000000000000000) in
  let w3 = put_u_d1(fd, v, 100000000000000) in
  let w4 = put_u_d1(fd, v, 10000000000000) in
  let w5 = put_u_d1(fd, v, 1000000000000) in
  let w6 = put_u_d1(fd, v, 100000000000) in
  let w7 = put_u_d1(fd, v, 10000000000) in
  let w8 = put_u_d1(fd, v, 1000000000) in
  let w9 = put_u_d1(fd, v, 100000000) in
  let w10 = put_u_d1(fd, v, 10000000) in
  let w11 = put_u_d1(fd, v, 1000000) in
  let w12 = put_u_d1(fd, v, 100000) in
  let w13 = put_u_d1(fd, v, 10000) in
  let w14 = put_u_d1(fd, v, 1000) in
  let w15 = put_u_d1(fd, v, 100) in
  let w16 = put_u_d1(fd, v, 10) in
  let w17 = sys_write_byte(fd, 48 + (v % 10)) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17;

effect(write)
fn put_i64_raw(fd:int, v:int) -> int =
  v == 0 ? sys_write_byte(fd, 48) :
  (v < 0 ? (let a = sys_write_byte(fd, 45) in let b = put_u_pos(fd, 0 - v) in a + b) :
   put_u_pos(fd, v));

effect(write)
fn put_i64_ln(fd:int, v:int) -> int =
  let w0 = put_i64_raw(fd, v) in
  let w1 = sys_write_byte(fd, 10) in
  w0 + w1;

effect(write)
fn put_st(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27426364816979314, 7) in
  let w2 = put_u56(1, 14137668223202163, 7) in
  let w3 = put_u56(1, 30515164531010608, 7) in
  let w4 = put_u56(1, 2952395854341221, 7) in
  w0 + w1 + w2 + w3 + w4;

effect(write)
fn put_cons(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 31352720839767410, 7) in
  let w2 = put_u56(1, 28259057070863214, 7) in
  let w3 = put_u56(1, 35295927194630690, 7) in
  let w4 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4;

effect(write)
fn put_auth(d:int) -> int =
  let w0 = put_u56(1, 31358571809677947, 7) in
  let w1 = put_u56(1, 16363363243813234, 7) in
  let w2 = put_u56(1, 11533689385588, 6) in
  w0 + w1 + w2;

effect(write)
fn put_slip(d:int) -> int =
  let w0 = put_u56(1, 29669721749529211, 7) in
  let w1 = put_u56(1, 31648795484970862, 7) in
  let w2 = put_u56(1, 32215940379010913, 7) in
  let w3 = put_u56(1, 175990133, 4) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_sett(d:int) -> int =
  let w0 = put_u56(1, 28555890800140923, 7) in
  let w1 = put_u56(1, 32715016686106226, 7) in
  let w2 = put_u56(1, 45053474162, 5) in
  w0 + w1 + w2;

fn is_st(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_tf(ai:int) -> int =
  ((eq_u56(ai, 0, 12792153838464301, 7) == 1) && (eq_u56(ai, 7, 6645094, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_ec(ai:int) -> int =
  ((eq_u56(ai, 0, 31369493878222125, 7) == 1) && (eq_u56(ai, 7, 28555890800143735, 7) == 1) && (eq_u56(ai, 14, 6649458, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;

fn is_sf(ai:int) -> int =
  ((eq_u56(ai, 0, 12777864347987245, 7) == 1) && (eq_u56(ai, 7, 1819044198, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn is_ea(ai:int) -> int =
  ((eq_u56(ai, 0, 31369493878222125, 7) == 1) && (eq_u56(ai, 7, 114849394797943, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;

fn is_sl(ai:int) -> int =
  ((eq_u56(ai, 0, 31648795484957997, 7) == 1) && (eq_u56(ai, 7, 6645601, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_si(ai:int) -> int =
  ((eq_u56(ai, 0, 30527340751826221, 7) == 1) && (eq_u56(ai, 7, 32195308631436645, 7) == 1) && (eq_u56(ai, 14, 1953390953, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn clamp_fee(b:int) -> int = b < 0 ? 0 : (b > 500 ? 500 : b);

effect(write, exit_group)
fn nec_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_st(1) == 1) ? (let w = put_st(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 4 && is_tf(1) == 1) ?
    ((parse_i64_ok(2) == 1 && parse_i64_ok(3) == 1) ?
      (let v = parse_i64_val(2) != 0 ? clamp_fee(parse_i64_val(3) - 50) : clamp_fee(parse_i64_val(3)) in
       let w = put_i64_ln(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : sys_exit(2)) :
   ((argc == 4 && is_ec(1) == 1) ?
     ((parse_i64_ok(2) == 1 && parse_i64_ok(3) == 1) ?
       ((parse_i64_val(2) < 0 || parse_i64_val(3) < 0 || parse_i64_val(3) > 500) ? sys_exit(61) :
        (let w = put_cons(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) : sys_exit(2)) :
    ((argc == 5 && is_sf(1) == 1) ?
      ((parse_i64_ok(2) == 1 && parse_i64_ok(3) == 1 && parse_i64_ok(4) == 1) ?
        (let rq = parse_i64_val(2) in let lq = parse_i64_val(3) in let rs = parse_i64_val(4) in
         (rq < 0 || lq < 0 || rs < 0) ? sys_exit(62) :
         (let out = lq > rs ? (rq <= (lq - rs) ? rq : (lq - rs)) : 0 in
          let w = put_i64_ln(1, out) in sys_exit(w < (0 - 1000000) ? 99 : 0))) : sys_exit(2)) :
     ((argc == 6 && is_ea(1) == 1) ?
       ((parse_i64_ok(2) == 1 && parse_i64_ok(3) == 1 && parse_i64_ok(4) == 1 && parse_i64_ok(5) == 1) ?
         (let av = parse_i64_val(2) in let am = parse_i64_val(3) in let lm = parse_i64_val(4) in let bk = parse_i64_val(5) in
          (av < 0 || am < 0 || lm < 0 || bk != 0 || am <= 0 || am > lm || am > av) ? sys_exit(63) :
          (let w = put_auth(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) : sys_exit(2)) :
      ((argc == 5 && is_sl(1) == 1) ?
        ((parse_i64_ok(2) == 1 && parse_i64_ok(3) == 1 && parse_i64_ok(4) == 1) ?
          (let q = parse_i64_val(2) in let e = parse_i64_val(3) in let m = parse_i64_val(4) in
           (q <= 0 || e <= 0 || m < 0 || m > 1000 || (e * 10000) > (q * (10000 + m))) ? sys_exit(64) :
           (let w = put_slip(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) : sys_exit(2)) :
       ((argc == 9 && is_si(1) == 1) ?
         ((parse_i64_ok(2) == 1 && parse_i64_ok(3) == 1 && parse_i64_ok(4) == 1 && parse_i64_ok(5) == 1 &&
           parse_i64_ok(6) == 1 && parse_i64_ok(7) == 1 && parse_i64_ok(8) == 1) ?
           (let bb = parse_i64_val(2) in let sb = parse_i64_val(3) in let ba = parse_i64_val(4) in
            let sa = parse_i64_val(5) in let kb = parse_i64_val(6) in let ka = parse_i64_val(7) in
            let amt = parse_i64_val(8) in
            ((ba + sa) != (bb + sb) || ka != (kb + amt)) ? sys_exit(65) :
            (let w = put_sett(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) : sys_exit(2)) :
        sys_exit(2)))))));
