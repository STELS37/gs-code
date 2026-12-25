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
fn put_u1(fd:int, v:int) -> int =
  sys_write_byte(fd, 48 + (v % 10));

effect(write)
fn put_u_rec(fd:int, v:int) -> int =
  v >= 1000000000 ? (let w0 = put_u1(fd, v / 1000000000) in
    let r = v % 1000000000 in
    let w1 = put_u1(fd, r / 100000000) in
    let w2 = put_u1(fd, (r / 10000000) % 10) in
    let w3 = put_u1(fd, (r / 1000000) % 10) in
    let w4 = put_u1(fd, (r / 100000) % 10) in
    let w5 = put_u1(fd, (r / 10000) % 10) in
    let w6 = put_u1(fd, (r / 1000) % 10) in
    let w7 = put_u1(fd, (r / 100) % 10) in
    let w8 = put_u1(fd, (r / 10) % 10) in
    let w9 = put_u1(fd, r % 10) in
    w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 100000000 ? (let w1 = put_u1(fd, v / 100000000) in
    let w2 = put_u1(fd, (v / 10000000) % 10) in
    let w3 = put_u1(fd, (v / 1000000) % 10) in
    let w4 = put_u1(fd, (v / 100000) % 10) in
    let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 10000000 ? (let w2 = put_u1(fd, v / 10000000) in
    let w3 = put_u1(fd, (v / 1000000) % 10) in
    let w4 = put_u1(fd, (v / 100000) % 10) in
    let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 1000000 ? (let w3 = put_u1(fd, v / 1000000) in
    let w4 = put_u1(fd, (v / 100000) % 10) in
    let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 100000 ? (let w4 = put_u1(fd, v / 100000) in
    let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 10000 ? (let w5 = put_u1(fd, v / 10000) in
    let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w5 + w6 + w7 + w8 + w9) :
  (v >= 1000 ? (let w6 = put_u1(fd, v / 1000) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w6 + w7 + w8 + w9) :
  (v >= 100 ? (let w7 = put_u1(fd, v / 100) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w7 + w8 + w9) :
  (v >= 10 ? (let w8 = put_u1(fd, v / 10) in
    let w9 = put_u1(fd, v % 10) in
    w8 + w9) :
    put_u1(fd, v)))))))));

effect(write)
fn put_i64_line(fd:int, v:int) -> int =
  let w0 = v < 0 ? sys_write_byte(fd, 45) : 0 in
  let mag = v < 0 ? (0 - v) : v in
  let w1 = put_u_rec(fd, mag) in
  let w2 = sys_write_byte(fd, 10) in
  w0 + w1 + w2;

fn is_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 119165853969709, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn is_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn is_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_state(ai:int) -> int =
  ((eq_u56(ai, 0, 435744240755, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_reason(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956188018, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_review(ai:int) -> int =
  ((eq_u56(ai, 0, 131277444769138, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 22324829019396422, 7) in
  let w2 = put_u56(1, 25143946750809170, 7) in
  let w3 = put_u56(1, 22034570665936479, 7) in
  let w4 = put_u56(1, 23434235462505285, 7) in
  let w5 = put_u56(1, 32767037280362579, 7) in
  let w6 = put_u56(1, 13847452129049977, 7) in
  let w7 = put_u56(1, 32480064745858848, 7) in
  let w8 = put_u56(1, 9068983151505725, 7) in
  let w9 = put_u56(1, 14422759513026420, 7) in
  let w10 = put_u56(1, 28548172509225017, 7) in
  let w11 = put_u56(1, 170933604, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31648820009509477, 7) in
  let w2 = put_u56(1, 32767020436320879, 7) in
  let w3 = put_u56(1, 29400277126098297, 7) in
  let w4 = put_u56(1, 9618675685614958, 7) in
  let w5 = put_u56(1, 9697097509074035, 7) in
  let w6 = put_u56(1, 9661766251323962, 7) in
  let w7 = put_u56(1, 32767037280363052, 7) in
  let w8 = put_u56(1, 28555912040963961, 7) in
  let w9 = put_u56(1, 9618739015852644, 7) in
  let w10 = put_u56(1, 26866998040425831, 7) in
  let w11 = put_u56(1, 9680536099578224, 7) in
  let w12 = put_u56(1, 31371412534473018, 7) in
  let w13 = put_u56(1, 32476757586895220, 7) in
  let w14 = put_u56(1, 16100398450632051, 7) in
  let w15 = put_u56(1, 28548172509225516, 7) in
  let w16 = put_u56(1, 32407195504747108, 7) in
  let w17 = put_u56(1, 29400251139123573, 7) in
  let w18 = put_u56(1, 9634067820917345, 7) in
  let w19 = put_u56(1, 15534121035523172, 7) in
  let w20 = put_u56(1, 28201800593454950, 7) in
  let w21 = put_u56(1, 14418317774303795, 7) in
  let w22 = put_u56(1, 28541346997352243, 7) in
  let w23 = put_u56(1, 14465387079296568, 7) in
  let w24 = put_u56(1, 16107180573025587, 7) in
  let w25 = put_u56(1, 14748176366330930, 7) in
  let w26 = put_u56(1, 28481987093477432, 7) in
  let w27 = put_u56(1, 13567304330981944, 7) in
  let w28 = put_u56(1, 175972964, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43892424036, 5) in
  w0 + w1 + w2 + w3;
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
fn v_age(p:int, a:int) -> int =
  ((p == 0 && a == (0 - 99999)) || (p == 1 && a >= 0 && a <= 3650)) ? 1 : 0;

fn v_opt_age(a:int) -> int =
  (a == (0 - 99999) || (a >= 0 && a <= 3650)) ? 1 : 0;

fn v_opt_rel(r:int) -> int =
  (r == (0 - 99999) || (r >= (0 - 3650) && r <= 3650)) ? 1 : 0;

fn valid_of(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int) -> int =
  (v0 >= 0 && v0 <= 4 && v_age(v1, v2) == 1 && v_age(v3, v4) == 1 &&
   v_opt_age(v5) == 1 && v_opt_rel(v6) == 1 && v_opt_rel(v7) == 1 &&
   v8 >= 0 && v8 <= 120) ? 1 : 0;

fn of_reason(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int) -> int =
  valid_of(v0, v1, v2, v3, v4, v5, v6, v7, v8) == 0 ? (0 - 1) :
  (v0 == 1 ? 1 :
   (v0 == 2 ? 2 :
    (v3 == 1 && (v1 == 0 || v4 <= v2) ? 3 :
     (v0 == 3 && v1 == 0 ? 4 :
      (v6 != (0 - 99999) && v6 < 0 && (v1 == 0 || (0 - v2) <= v6) ? 5 :
       (v7 != (0 - 99999) && v7 < 0 && (v1 == 0 || (0 - v2) <= v7) ? 6 :
        (v8 > 0 && v6 != (0 - 99999) && v6 >= 0 ? 7 :
         (v1 == 1 ? (v2 > 30 ? 8 : 9) :
          (v0 == 4 || v5 == (0 - 99999) ? 0 :
           (v5 > 30 ? 8 : 9))))))))));

fn of_state(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int) -> int =
  let r = of_reason(v0, v1, v2, v3, v4, v5, v6, v7, v8) in
  (r < 0 || r > 9) ? (0 - 1) :
  (r == 0 ? 0 :
   (r == 1 || r == 4 || r == 7 || r == 9 ? 1 :
    (r == 2 ? 2 :
     (r == 3 ? 3 : 4))));

fn of_review(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int) -> int =
  let s = of_state(v0, v1, v2, v3, v4, v5, v6, v7, v8) in
  s < 0 ? (0 - 1) : ((s == 3 || s == 4) ? 1 : 0);
effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (n >= 1 && parse_i64_ok(3) == 0) || (n >= 2 && parse_i64_ok(4) == 0) || (n >= 3 && parse_i64_ok(5) == 0) ||
  (n >= 4 && parse_i64_ok(6) == 0) || (n >= 5 && parse_i64_ok(7) == 0) || (n >= 6 && parse_i64_ok(8) == 0) ||
  (n >= 7 && parse_i64_ok(9) == 0) || (n >= 8 && parse_i64_ok(10) == 0) || (n >= 9 && parse_i64_ok(11) == 0)
  ? finish(put_err_parse(0), 2) :
  (n < 9 ? finish(put_i64_line(1, 0 - 1), 0) :
   (let v0 = parse_i64_val(3) in let v1 = parse_i64_val(4) in let v2 = parse_i64_val(5) in
    let v3 = parse_i64_val(6) in let v4 = parse_i64_val(7) in let v5 = parse_i64_val(8) in
    let v6 = parse_i64_val(9) in let v7 = parse_i64_val(10) in let v8 = parse_i64_val(11) in
    eq_state(2) == 1 ? finish(put_i64_line(1, of_state(v0,v1,v2,v3,v4,v5,v6,v7,v8)), 0) :
    (eq_reason(2) == 1 ? finish(put_i64_line(1, of_reason(v0,v1,v2,v3,v4,v5,v6,v7,v8)), 0) :
     (eq_review(2) == 1 ? finish(put_i64_line(1, of_review(v0,v1,v2,v3,v4,v5,v6,v7,v8)), 0) :
      finish(put_err_mode(0), 2)))));
effect(write, exit_group)
fn finish(w:int, rc:int) -> int = sys_exit(w < (0 - 1000000) ? 99 : rc);
effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && is_eval(1) == 1 ? do_eval(ac) :
  (ac == 2 && is_neg(1) == 1 ? finish(put_neg(0), 0) :
   (ac == 2 && is_json(1) == 1 ? finish(put_json(0), 0) :
    finish(put_pass(0), 0)));
