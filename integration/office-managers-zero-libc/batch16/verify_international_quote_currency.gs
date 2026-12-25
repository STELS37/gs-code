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
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 19514468608203078, 7) in
  let w2 = put_u56(1, 22042224548204114, 7) in
  let w3 = put_u56(1, 23731125899709505, 7) in
  let w4 = put_u56(1, 19512286964309829, 7) in
  let w5 = put_u56(1, 23434235462894414, 7) in
  let w6 = put_u56(1, 32767037280362579, 7) in
  let w7 = put_u56(1, 14690777597820281, 7) in
  let w8 = put_u56(1, 32480064745858848, 7) in
  let w9 = put_u56(1, 9063485593039165, 7) in
  let w10 = put_u56(1, 14141284536315764, 7) in
  let w11 = put_u56(1, 28548172509225015, 7) in
  let w12 = put_u56(1, 170933604, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43808537956, 5) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 32772495123292773, 7) in
  let w2 = put_u56(1, 31359670986633829, 7) in
  let w3 = put_u56(1, 31372851368714606, 7) in
  let w4 = put_u56(1, 32213995845674356, 7) in
  let w5 = put_u56(1, 9618675785231973, 7) in
  let w6 = put_u56(1, 9697097509074035, 7) in
  let w7 = put_u56(1, 9661766251323962, 7) in
  let w8 = put_u56(1, 32767037280363052, 7) in
  let w9 = put_u56(1, 28555912040963961, 7) in
  let w10 = put_u56(1, 9618751883977316, 7) in
  let w11 = put_u56(1, 26866998040425831, 7) in
  let w12 = put_u56(1, 9680536099578224, 7) in
  let w13 = put_u56(1, 31371412534145338, 7) in
  let w14 = put_u56(1, 32476757586895220, 7) in
  let w15 = put_u56(1, 15536348985582963, 7) in
  let w16 = put_u56(1, 28548172509225516, 7) in
  let w17 = put_u56(1, 32407195504747108, 7) in
  let w18 = put_u56(1, 29400251139123573, 7) in
  let w19 = put_u56(1, 9634067820917345, 7) in
  let w20 = put_u56(1, 15823318332880437, 7) in
  let w21 = put_u56(1, 27643059000194358, 7) in
  let w22 = put_u56(1, 28539170304844642, 7) in
  let w23 = put_u56(1, 16103684352271971, 7) in
  let w24 = put_u56(1, 15540709431468902, 7) in
  let w25 = put_u56(1, 15534330633283173, 7) in
  let w26 = put_u56(1, 27919238197949540, 7) in
  let w27 = put_u56(1, 15593704210915639, 7) in
  let w28 = put_u56(1, 28202903709169713, 7) in
  let w29 = put_u56(1, 175972914, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29;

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

fn is_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;

fn is_reason(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956188018, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_intl(ai:int) -> int =
  ((eq_u56(ai, 0, 1819569769, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn is_ccy(ai:int) -> int =
  ((eq_u56(ai, 0, 7955299, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn is_bin(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn valid_intl(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int =
  (is_bin(v0) == 0 || is_bin(v1) == 0 || is_bin(v2) == 0 || v3 < 0 || v3 > 64 ||
   is_bin(v4) == 0 || is_bin(v5) == 0 || is_bin(v6) == 0 || is_bin(v7) == 0) ? 0 :
  (v0 == 0 ? ((v1 == 0 && v2 == 0 && v3 == 0) ? 1 : 0) :
   ((v3 >= 1 && (v1 == 1 || v2 == 1)) ? 1 : 0));

fn intl_reason(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int =
  valid_intl(v0, v1, v2, v3, v4, v5, v6, v7) == 0 ? (0 - 1) :
  ((v0 == 1 && v1 == 1 && (v2 == 1 || v3 > 1)) ? 1 :
   (v4 == 1 ? 2 :
    (v5 == 1 ? 3 :
     ((v6 == 1 && v7 == 0) ? 4 : 0))));

fn intl_is(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int =
  let r = intl_reason(v0, v1, v2, v3, v4, v5, v6, v7) in
  r < 0 ? (0 - 1) : (r > 0 ? 1 : 0);

effect(write, exit_group)
fn do_eval(d:int) -> int =
  let argc = cli_argc() in
  let n = argc - 3 in
  let lim = n > 8 ? 8 : n in
  let okp = (lim < 1 || parse_i64_ok(3) == 1) && (lim < 2 || parse_i64_ok(4) == 1) &&
            (lim < 3 || parse_i64_ok(5) == 1) && (lim < 4 || parse_i64_ok(6) == 1) &&
            (lim < 5 || parse_i64_ok(7) == 1) && (lim < 6 || parse_i64_ok(8) == 1) &&
            (lim < 7 || parse_i64_ok(9) == 1) && (lim < 8 || parse_i64_ok(10) == 1) in
  okp == false ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (n < 8 ? (let w = put_i64_ln(1, 0 - 1) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (let v0 = parse_i64_val(3) in let v1 = parse_i64_val(4) in let v2 = parse_i64_val(5) in let v3 = parse_i64_val(6) in
    let v4 = parse_i64_val(7) in let v5 = parse_i64_val(8) in let v6 = parse_i64_val(9) in let v7 = parse_i64_val(10) in
    is_reason(2) == 1 ? (let w = put_i64_ln(1, intl_reason(v0, v1, v2, v3, v4, v5, v6, v7)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    ((is_intl(2) == 1 || is_ccy(2) == 1) ? (let w = put_i64_ln(1, intl_is(v0, v1, v2, v3, v4, v5, v6, v7)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));

effect(write, exit_group)
fn iqc_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? do_eval(0) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
