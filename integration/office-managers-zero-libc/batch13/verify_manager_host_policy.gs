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
  let w1 = put_u56(1, 18381915864127814, 7) in
  let w2 = put_u56(1, 23449595322451271, 7) in
  let w3 = put_u56(1, 18939415536623444, 7) in
  let w4 = put_u56(1, 9098816297902169, 7) in
  let w5 = put_u56(1, 17303514471620976, 7) in
  let w6 = put_u56(1, 27432158523567928, 7) in
  let w7 = put_u56(1, 13284510971159666, 7) in
  let w8 = put_u56(1, 27431094779392561, 7) in
  let w9 = put_u56(1, 27415361174519148, 7) in
  let w10 = put_u56(1, 2867790002613353, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43791760740, 5) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31069368791736933, 7) in
  let w2 = put_u56(1, 31358266816948065, 7) in
  let w3 = put_u56(1, 29674098433815667, 7) in
  let w4 = put_u56(1, 32777687904975203, 7) in
  let w5 = put_u56(1, 9634068848538721, 7) in
  let w6 = put_u56(1, 9618675146637648, 7) in
  let w7 = put_u56(1, 26873663679783280, 7) in
  let w8 = put_u56(1, 9680536099578224, 7) in
  let w9 = put_u56(1, 27432158556338234, 7) in
  let w10 = put_u56(1, 32476757587354738, 7) in
  let w11 = put_u56(1, 14127874590401907, 7) in
  let w12 = put_u56(1, 30506450198733356, 7) in
  let w13 = put_u56(1, 28259044202475615, 7) in
  let w14 = put_u56(1, 28748020806990370, 7) in
  let w15 = put_u56(1, 16363363242895713, 7) in
  let w16 = put_u56(1, 32767050462145584, 7) in
  let w17 = put_u56(1, 14973567711272805, 7) in
  let w18 = put_u56(1, 27362872144831030, 7) in
  let w19 = put_u56(1, 14971381451208758, 7) in
  let w20 = put_u56(1, 14465386337875768, 7) in
  let w21 = put_u56(1, 27363774339561318, 7) in
  let w22 = put_u56(1, 13573678163113777, 7) in
  let w23 = put_u56(1, 13901547326420066, 7) in
  let w24 = put_u56(1, 28209492191896417, 7) in
  let w25 = put_u56(1, 28488763813540452, 7) in
  let w26 = put_u56(1, 28258776904970297, 7) in
  let w27 = put_u56(1, 35221997653013299, 7) in
  let w28 = put_u56(1, 10, 1) in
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

fn m_ok(ai:int) -> int =
  ((eq_u56(ai, 0, 27503, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

fn m_rea(ai:int) -> int =
  ((eq_u56(ai, 0, 32491047277913458, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;

fn m_pa(ai:int) -> int =
  ((eq_u56(ai, 0, 33039634677391728, 7) == 1) && (eq_u56(ai, 7, 26740, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
effect(write)
fn put_i64_ln(fd:int, v:int) -> int =
  let w0 = v < 0 ? (let a = sys_write_byte(fd, 45) in let b = sys_write_byte(fd, 49) in a + b) :
           (v >= 10 ? (let a = sys_write_byte(fd, 48 + (v / 10)) in let b = sys_write_byte(fd, 48 + (v % 10)) in a + b) :
            sys_write_byte(fd, 48 + v)) in
  let w1 = sys_write_byte(fd, 10) in
  w0 + w1;

fn ib(x:int) -> int = (x == 0 || x == 1) ? 1 : 0;
fn bad_e(argc:int) -> int =
  (argc >= 4 && parse_i64_ok(3) == 0) ? 1 : ((argc >= 5 && parse_i64_ok(4) == 0) ? 1 :
  ((argc >= 6 && parse_i64_ok(5) == 0) ? 1 : ((argc >= 7 && parse_i64_ok(6) == 0) ? 1 : 0)));
effect(write, exit_group)
fn cmd_eval(argc:int) -> int =
  bad_e(argc) == 1 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = argc >= 4 ? parse_i64_val(3) : 0 in
   let v1 = argc >= 5 ? parse_i64_val(4) : 0 in
   let v2 = argc >= 6 ? parse_i64_val(5) : 0 in
   let v3 = argc >= 7 ? parse_i64_val(6) : 0 in
   let n = argc - 3 in
   m_ok(2) == 1 ? (let r = (n < 3 || ib(v0) == 0 || ib(v1) == 0 || ib(v2) == 0) ? (0 - 1) : (v0 * v1 * v2) in
                   let w = put_i64_ln(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (m_rea(2) == 1 ? (let r = (n < 3 || ib(v0) == 0 || ib(v1) == 0 || ib(v2) == 0) ? (0 - 1) : ((1 - v0) + (1 - v1) * 2 + (1 - v2) * 4) in
                     let w = put_i64_ln(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (m_pa(2) == 1 ? (let r = (n < 4 || ib(v0) == 0 || ib(v1) == 0 || ib(v2) == 0 || ib(v3) == 0) ? (0 - 1) : (v0 * v1 * v2 * v3) in
                     let w = put_i64_ln(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));
effect(write, exit_group)
fn mh_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? cmd_eval(argc) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
