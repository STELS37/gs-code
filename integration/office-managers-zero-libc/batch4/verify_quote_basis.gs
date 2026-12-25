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
fn eq_cycles(ai:int) -> int =
  ((eq_u56(ai, 0, 126879447349603, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_tonnes(ai:int) -> int =
  ((eq_u56(ai, 0, 126879481622388, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_ctrip(ai:int) -> int =
  ((eq_u56(ai, 0, 32216100669452131, 7) == 1) && (eq_u56(ai, 7, 28777, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
fn eq_ctonne(ai:int) -> int =
  ((eq_u56(ai, 0, 31371675739320163, 7) == 1) && (eq_u56(ai, 7, 6647406, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;
fn eq_kind(ai:int) -> int =
  ((eq_u56(ai, 0, 1684957547, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_topic(ai:int) -> int =
  ((eq_u56(ai, 0, 426970738548, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_drv(ai:int) -> int =
  ((eq_u56(ai, 0, 32495402425610852, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 23731125899712838, 7) in
  let w2 = put_u56(1, 23443044992966469, 7) in
  let w3 = put_u56(1, 31560739642757152, 7) in
  let w4 = put_u56(1, 13859865712226913, 7) in
  let w5 = put_u56(1, 33045960371285817, 7) in
  let w6 = put_u56(1, 13291160485524065, 7) in
  let w7 = put_u56(1, 30506450198732856, 7) in
  let w8 = put_u56(1, 29661963809665597, 7) in
  let w9 = put_u56(1, 11202304697708, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31372851180872293, 7) in
  let w2 = put_u56(1, 29681734650783092, 7) in
  let w3 = put_u56(1, 27431110584312435, 7) in
  let w4 = put_u56(1, 22555631218292084, 7) in
  let w5 = put_u56(1, 30718345411253057, 7) in
  let w6 = put_u56(1, 32476757586637921, 7) in
  let w7 = put_u56(1, 12442323265021299, 7) in
  let w8 = put_u56(1, 31630151149118242, 7) in
  let w9 = put_u56(1, 16363363243357025, 7) in
  let w10 = put_u56(1, 29682842734832691, 7) in
  let w11 = put_u56(1, 32496484656049775, 7) in
  let w12 = put_u56(1, 9618769213285477, 7) in
  let w13 = put_u56(1, 32495402425610852, 7) in
  let w14 = put_u56(1, 28259044202475615, 7) in
  let w15 = put_u56(1, 27426364813752866, 7) in
  let w16 = put_u56(1, 27426628102809970, 7) in
  let w17 = put_u56(1, 13856193246491507, 7) in
  let w18 = put_u56(1, 32195304214375481, 7) in
  let w19 = put_u56(1, 32496484656051044, 7) in
  let w20 = put_u56(1, 9618769213285477, 7) in
  let w21 = put_u56(1, 31630116487720820, 7) in
  let w22 = put_u56(1, 16363363243357025, 7) in
  let w23 = put_u56(1, 29661963842500402, 7) in
  let w24 = put_u56(1, 12437925218510188, 7) in
  let w25 = put_u56(1, 26851673447428898, 7) in
  let w26 = put_u56(1, 9629751314573427, 7) in
  let w27 = put_u56(1, 16105875674702394, 7) in
  let w28 = put_u56(1, 14693212827760485, 7) in
  let w29 = put_u56(1, 13618776057918003, 7) in
  let w30 = put_u56(1, 27693834036077624, 7) in
  let w31 = put_u56(1, 15539605691589941, 7) in
  let w32 = put_u56(1, 27926918391424054, 7) in
  let w33 = put_u56(1, 27923619148489780, 7) in
  let w34 = put_u56(1, 13617684380923491, 7) in
  let w35 = put_u56(1, 27362863889791078, 7) in
  let w36 = put_u56(1, 11532564312930, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 29661963809733988, 7) in
  let w4 = put_u56(1, 11202304697708, 6) in
  w0 + w1 + w2 + w3 + w4;
effect(write)
fn put_err_parse(d:int) -> int =
  let w0 = put_u56(2, 33335445044744773, 7) in
  let w1 = put_u56(2, 31077835282672737, 7) in
  let w2 = put_u56(2, 11486443824500, 6) in
  w0 + w1 + w2;
effect(write)
fn put_err_mode(d:int) -> int =
  let w0 = put_u56(2, 30239271840535109, 7) in
  let w1 = put_u56(2, 33325237218537326, 7) in
  let w2 = put_u56(2, 29117685486873697, 7) in
  let w3 = put_u56(2, 685157, 3) in
  w0 + w1 + w2 + w3;
effect(write)
fn put_err_missing(d:int) -> int =
  let w0 = put_u56(2, 32485539736343109, 7) in
  let w1 = put_u56(2, 33325237100505459, 7) in
  let w2 = put_u56(2, 29117685486873697, 7) in
  let w3 = put_u56(2, 685157, 3) in
  w0 + w1 + w2 + w3;
fn bool_ok(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn dim_ok(v:int) -> int = (v >= 1 && v <= 1000000) ? 1 : 0;

fn act_valid(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int) -> int =
  (bool_ok(v0) == 1 && bool_ok(v1) == 1 && bool_ok(v2) == 1 && bool_ok(v3) == 1 && bool_ok(v4) == 1 &&
   bool_ok(v5) == 1 && bool_ok(v6) == 1 && bool_ok(v7) == 1 && bool_ok(v8) == 1 && bool_ok(v9) == 1 &&
   (v3 == 1 || v4 == 0)) ? 1 : 0;

fn act_kind(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int) -> int =
  act_valid(v0,v1,v2,v3,v4,v5,v6,v7,v8,v9) == 0 ? (0 - 1) :
  ((v0 != 0 || v1 != 0) ? 1 :
   (v2 != 0 ? 2 :
    ((v3 != 0 && v4 == 0) ? 3 :
     ((v3 != 0 && v4 != 0) ? ((v5 == 0 || v6 == 0 || v7 == 0 || v8 == 0) ? 4 : 5) :
      (v9 != 0 ? 3 : 0)))));

fn act_topic(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int) -> int =
  act_valid(v0,v1,v2,v3,v4,v5,v6,v7,v8,v9) == 0 ? (0 - 1) :
  ((v0 != 0 || v1 != 0 || v2 != 0 || (v3 != 0 && v4 == 0)) ? 0 :
   ((v3 != 0 && v4 != 0) ? (v5 == 0 ? 2 : (v6 == 0 ? 3 : (v7 == 0 ? 4 : (v8 == 0 ? 5 : 0)))) :
    (v9 != 0 ? 0 : 1)));

fn qb_drivers(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int) -> int =
  (bool_ok(v0) == 0 || bool_ok(v1) == 0 || bool_ok(v2) == 0 || bool_ok(v3) == 0 ||
   bool_ok(v4) == 0 || bool_ok(v5) == 0 || bool_ok(v6) == 0 || (v0 == 0 && v1 == 1)) ? (0 - 1) :
  ((v0 == 0 ? 1 : 0) + (v2 == 0 ? 2 : 0) + (v3 == 0 ? 4 : 0) +
   ((v1 != 0 && v4 == 0) ? 8 : 0) + ((v1 != 0 && v5 == 0) ? 16 : 0) + (v6 == 0 ? 32 : 0));
effect(write, exit_group)
fn do_eval_res(n:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int) -> int =
  eq_cycles(2) == 1 ? finish(put_i64_line(1, (n < 2 || dim_ok(v0) == 0 || dim_ok(v1) == 0) ? (0 - 1) : (v0 / v1)), 0) :
  (eq_tonnes(2) == 1 ? finish(put_i64_line(1, (n < 3 || dim_ok(v0) == 0 || dim_ok(v1) == 0 || dim_ok(v2) == 0) ? (0 - 1) : ((v0 / v1) * v2)), 0) :
   (eq_ctrip(2) == 1 ? finish(put_i64_line(1, (n < 2 || v0 < 1 || v0 > 1000000000 || v1 < 1 || v1 > 100000) ? (0 - 1) : ((v0 * v1) / 100)), 0) :
    (eq_ctonne(2) == 1 ? finish(put_i64_line(1, (n < 3 || v0 < 1 || v0 > 1000000000 || v1 < 1 || v1 > 100000 || dim_ok(v2) == 0) ? (0 - 1) : ((v0 * v1) / v2)), 0) :
     (eq_kind(2) == 1 ? finish(put_i64_line(1, n < 10 ? (0 - 1) : act_kind(v0,v1,v2,v3,v4,v5,v6,v7,v8,v9)), 0) :
      (eq_topic(2) == 1 ? finish(put_i64_line(1, n < 10 ? (0 - 1) : act_topic(v0,v1,v2,v3,v4,v5,v6,v7,v8,v9)), 0) :
       (eq_drv(2) == 1 ? finish(put_i64_line(1, n < 7 ? (0 - 1) : qb_drivers(v0,v1,v2,v3,v4,v5,v6)), 0) :
        finish(put_err_mode(0), 2)))))));

effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (n >= 1 && parse_i64_ok(3) == 0) || (n >= 2 && parse_i64_ok(4) == 0) || (n >= 3 && parse_i64_ok(5) == 0) ||
  (n >= 4 && parse_i64_ok(6) == 0) || (n >= 5 && parse_i64_ok(7) == 0) || (n >= 6 && parse_i64_ok(8) == 0) ||
  (n >= 7 && parse_i64_ok(9) == 0) || (n >= 8 && parse_i64_ok(10) == 0) || (n >= 9 && parse_i64_ok(11) == 0) ||
  (n >= 10 && parse_i64_ok(12) == 0)
  ? finish(put_err_parse(0), 2) :
  do_eval_res(n,
    n >= 1 ? parse_i64_val(3) : 0, n >= 2 ? parse_i64_val(4) : 0, n >= 3 ? parse_i64_val(5) : 0,
    n >= 4 ? parse_i64_val(6) : 0, n >= 5 ? parse_i64_val(7) : 0, n >= 6 ? parse_i64_val(8) : 0,
    n >= 7 ? parse_i64_val(9) : 0, n >= 8 ? parse_i64_val(10) : 0, n >= 9 ? parse_i64_val(11) : 0,
    n >= 10 ? parse_i64_val(12) : 0);
effect(write, exit_group)
fn finish(w:int, rc:int) -> int = sys_exit(w < (0 - 1000000) ? 99 : rc);
effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 2 && is_eval(1) == 1 ? (ac < 3 ? finish(put_err_missing(0), 2) : do_eval(ac)) :
  (ac >= 2 && is_neg(1) == 1 ? finish(put_neg(0), 0) :
   (ac >= 2 && is_json(1) == 1 ? finish(put_json(0), 0) :
    finish(put_pass(0), 0)));
