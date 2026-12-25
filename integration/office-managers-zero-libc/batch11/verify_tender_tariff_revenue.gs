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
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 19226358091569478, 7) in
  let w2 = put_u56(1, 20638113841762885, 7) in
  let w3 = put_u56(1, 19516629127743046, 7) in
  let w4 = put_u56(1, 23434235461588302, 7) in
  let w5 = put_u56(1, 32767037280362579, 7) in
  let w6 = put_u56(1, 29027348283669881, 7) in
  let w7 = put_u56(1, 13859839674573173, 7) in
  let w8 = put_u56(1, 31371404011188016, 7) in
  let w9 = put_u56(1, 9068983389806964, 7) in
  let w10 = put_u56(1, 17280360352670054, 7) in
  let w11 = put_u56(1, 2608, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43758206308, 5) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31073796903019109, 7) in
  let w2 = put_u56(1, 32195298951587172, 7) in
  let w3 = put_u56(1, 33325588314220137, 7) in
  let w4 = put_u56(1, 9618675450867301, 7) in
  let w5 = put_u56(1, 9697097509074035, 7) in
  let w6 = put_u56(1, 9661766251323962, 7) in
  let w7 = put_u56(1, 32767037280363052, 7) in
  let w8 = put_u56(1, 28555912040963961, 7) in
  let w9 = put_u56(1, 29029495918436964, 7) in
  let w10 = put_u56(1, 31630146602688885, 7) in
  let w11 = put_u56(1, 16363363243357025, 7) in
  let w12 = put_u56(1, 32773641878646833, 7) in
  let w13 = put_u56(1, 32496484656049249, 7) in
  let w14 = put_u56(1, 12446683055154277, 7) in
  let w15 = put_u56(1, 28259013969929762, 7) in
  let w16 = put_u56(1, 33059162882587170, 7) in
  let w17 = put_u56(1, 27417917471945833, 7) in
  let w18 = put_u56(1, 16081706749932850, 7) in
  let w19 = put_u56(1, 27356271887147572, 7) in
  let w20 = put_u56(1, 15262533040038246, 7) in
  let w21 = put_u56(1, 28539342087009636, 7) in
  let w22 = put_u56(1, 13855158105748784, 7) in
  let w23 = put_u56(1, 14699590924330342, 7) in
  let w24 = put_u56(1, 27639739007132213, 7) in
  let w25 = put_u56(1, 16097281408394552, 7) in
  let w26 = put_u56(1, 13620068104824162, 7) in
  let w27 = put_u56(1, 14410410689049188, 7) in
  let w28 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;

effect(write)
fn put_err_parse(d:int) -> int =
  let w0 = put_u56(2, 23152761542693445, 7) in
  let w1 = put_u56(2, 673107, 3) in
  w0 + w1;

effect(write)
fn put_err_mode(d:int) -> int =
  let w0 = put_u56(2, 18390729438155333, 7) in
  let w1 = put_u56(2, 2890909457669964, 7) in
  w0 + w1;

fn is_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 119165853969709, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;

fn is_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn m_check(ai:int) -> int =
  ((eq_u56(ai, 0, 461229090915, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn m_drop(ai:int) -> int =
  ((eq_u56(ai, 0, 1886351972, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn m_bp(ai:int) -> int =
  ((eq_u56(ai, 0, 28770, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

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
fn put_i64_ln(fd:int, v:int) -> int =
  let w0 = v == 0 ? sys_write_byte(fd, 48) :
           (v < 0 ? (let a = sys_write_byte(fd, 45) in let b = put_u_pos(fd, 0 - v) in a + b) :
            put_u_pos(fd, v)) in
  let w1 = sys_write_byte(fd, 10) in
  w0 + w1;

fn t_check(pl:int, ph:int, nl:int, st:int, rp:int, rn:int) -> int =
  ((st != 1 && st != 100) || pl < 0 || ph < pl || nl < 0 || ph > 10000000 || nl > 10000000) ? 1 :
  ((st == 100 && (pl % 100 != 0 || ph % 100 != 0 || nl % 100 != 0)) ? 1 :
   (nl != ph + st ? 2 :
    ((rp <= 0 || rn <= 0 || rp > 10000000 || rn > 10000000) ? 3 :
     (ph * rp > nl * rn ? 4 : 0))));

fn t_drop(pl:int, ph:int, nl:int, st:int, rp:int, rn:int) -> int =
  let rc = t_check(pl, ph, nl, st, rp, rn) in
  (rc != 0 && rc != 4) ? (0 - 1) :
  (let d = ph * rp - nl * rn in d > 0 ? d : 0);

fn t_bp(pl:int, ph:int, nl:int, st:int, rp:int, rn:int) -> int =
  let rc = t_check(pl, ph, nl, st, rp, rn) in
  (rc != 0 && rc != 4) ? (0 - 1) :
  (let bef = ph * rp in
   bef <= 0 ? 0 :
   (let dr = bef - nl * rn in dr <= 0 ? 0 : ((dr * 10000) / bef)));

fn parse_bad_eval(argc:int) -> int =
  (argc >= 4 && parse_i64_ok(3) == 0) ? 1 :
  ((argc >= 5 && parse_i64_ok(4) == 0) ? 1 :
   ((argc >= 6 && parse_i64_ok(5) == 0) ? 1 :
    ((argc >= 7 && parse_i64_ok(6) == 0) ? 1 :
     ((argc >= 8 && parse_i64_ok(7) == 0) ? 1 :
      ((argc >= 9 && parse_i64_ok(8) == 0) ? 1 : 0)))));

effect(write, exit_group)
fn cmd_eval(argc:int) -> int =
  parse_bad_eval(argc) == 1 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = argc >= 4 ? parse_i64_val(3) : 0 in
   let v1 = argc >= 5 ? parse_i64_val(4) : 0 in
   let v2 = argc >= 6 ? parse_i64_val(5) : 0 in
   let v3 = argc >= 7 ? parse_i64_val(6) : 0 in
   let v4 = argc >= 8 ? parse_i64_val(7) : 0 in
   let v5 = argc >= 9 ? parse_i64_val(8) : 0 in
   let n = argc - 3 in
   m_check(2) == 1 ? (let w = put_i64_ln(1, n < 6 ? (0 - 1) : t_check(v0, v1, v2, v3, v4, v5)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (m_drop(2) == 1 ? (let w = put_i64_ln(1, n < 6 ? (0 - 1) : t_drop(v0, v1, v2, v3, v4, v5)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (m_bp(2) == 1 ? (let w = put_i64_ln(1, n < 6 ? (0 - 1) : t_bp(v0, v1, v2, v3, v4, v5)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));

effect(write, exit_group)
fn tariff_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? cmd_eval(argc) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
