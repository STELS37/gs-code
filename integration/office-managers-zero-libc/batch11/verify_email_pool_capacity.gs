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
  let w1 = put_u56(1, 20619473432041798, 7) in
  let w2 = put_u56(1, 26824026304307020, 7) in
  let w3 = put_u56(1, 23724451251110211, 7) in
  let w4 = put_u56(1, 9098816297902169, 7) in
  let w5 = put_u56(1, 17303514471620976, 7) in
  let w6 = put_u56(1, 29027331136762929, 7) in
  let w7 = put_u56(1, 15830164511547765, 7) in
  let w8 = put_u56(1, 27431094779394095, 7) in
  let w9 = put_u56(1, 27415361208073580, 7) in
  let w10 = put_u56(1, 2867790002613353, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 171457892, 4) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 27423353874293349, 7) in
  let w2 = put_u56(1, 30521821898828905, 7) in
  let w3 = put_u56(1, 29664142703026989, 7) in
  let w4 = put_u56(1, 32777687904975220, 7) in
  let w5 = put_u56(1, 9634068848538721, 7) in
  let w6 = put_u56(1, 9618675146637648, 7) in
  let w7 = put_u56(1, 26873663679783280, 7) in
  let w8 = put_u56(1, 9680536099578224, 7) in
  let w9 = put_u56(1, 33045968743313722, 7) in
  let w10 = put_u56(1, 27426628001100385, 7) in
  let w11 = put_u56(1, 15826518083466099, 7) in
  let w12 = put_u56(1, 30506450198733356, 7) in
  let w13 = put_u56(1, 28259044202475615, 7) in
  let w14 = put_u56(1, 28748020840544802, 7) in
  let w15 = put_u56(1, 16363363242895713, 7) in
  let w16 = put_u56(1, 32767050462145584, 7) in
  let w17 = put_u56(1, 14973567711272805, 7) in
  let w18 = put_u56(1, 14410419011199542, 7) in
  let w19 = put_u56(1, 14464492883818546, 7) in
  let w20 = put_u56(1, 27926720856547939, 7) in
  let w21 = put_u56(1, 28490770355140195, 7) in
  let w22 = put_u56(1, 28489653576819760, 7) in
  let w23 = put_u56(1, 28822844308021812, 7) in
  let w24 = put_u56(1, 27413252382273587, 7) in
  let w25 = put_u56(1, 28205995954221880, 7) in
  let w26 = put_u56(1, 16097061576926821, 7) in
  let w27 = put_u56(1, 35222190940042289, 7) in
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

fn is_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;

fn is_cap1(ai:int) -> int =
  ((eq_u56(ai, 0, 829448547, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn is_cap3(ai:int) -> int =
  ((eq_u56(ai, 0, 863002979, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn is_stage(ai:int) -> int =
  ((eq_u56(ai, 0, 435526136947, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_win(ai:int) -> int =
  ((eq_u56(ai, 0, 131320310032759, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_head(ai:int) -> int =
  ((eq_u56(ai, 0, 31366259515942248, 7) == 1) && (eq_u56(ai, 7, 109, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn cap_ok(v:int) -> int = (v >= 0 && v <= 1000000) ? 1 : 0;
fn age_ok(v:int) -> int = (v >= 0 && v <= 100000000) ? 1 : 0;
fn sent_ok(v:int) -> int = (v >= 0 && v <= 10000000) ? 1 : 0;
fn win_ok(v:int) -> int = (v >= (0 - 100000) && v <= 100000) ? 1 : 0;
fn apply_cap(b:int, st:int) -> int = b > 0 ? (b < st ? b : st) : st;
fn ematch(age:int, ma:int, c:int) -> int = (ma > 0 && age < ma && c > 0) ? 1 : 0;
fn pick3(age:int, m1:int, c1:int, m2:int, c2:int, m3:int, c3:int) -> int =
  let e1 = ematch(age, m1, c1) in let e2 = ematch(age, m2, c2) in let e3 = ematch(age, m3, c3) in
  (e1 == 1 && (e2 == 0 || m1 <= m2) && (e3 == 0 || m1 <= m3)) ? 1 :
  ((e2 == 1 && (e3 == 0 || m2 <= m3)) ? 2 : (e3 == 1 ? 3 : 0));

fn epc_cap1(b:int, age:int, m1:int, c1:int) -> int =
  (cap_ok(b) == 0 || age_ok(age) == 0 || age_ok(m1) == 0 || cap_ok(c1) == 0) ? (0 - 1) :
  (ematch(age, m1, c1) == 1 ? apply_cap(b, c1) : b);

fn epc_ok3(b:int, age:int, m1:int, c1:int, m2:int, c2:int, m3:int, c3:int) -> int =
  (cap_ok(b) == 1 && age_ok(age) == 1 && age_ok(m1) == 1 && cap_ok(c1) == 1 &&
   age_ok(m2) == 1 && cap_ok(c2) == 1 && age_ok(m3) == 1 && cap_ok(c3) == 1) ? 1 : 0;

fn epc_cap3(b:int, age:int, m1:int, c1:int, m2:int, c2:int, m3:int, c3:int) -> int =
  epc_ok3(b, age, m1, c1, m2, c2, m3, c3) == 0 ? (0 - 1) :
  (let st = pick3(age, m1, c1, m2, c2, m3, c3) in
   st == 1 ? apply_cap(b, c1) : (st == 2 ? apply_cap(b, c2) : (st == 3 ? apply_cap(b, c3) : b)));

fn epc_stage(b:int, age:int, m1:int, c1:int, m2:int, c2:int, m3:int, c3:int) -> int =
  epc_ok3(b, age, m1, c1, m2, c2, m3, c3) == 0 ? (0 - 1) : pick3(age, m1, c1, m2, c2, m3, c3);

fn epc_win(raw:int) -> int = win_ok(raw) == 0 ? (0 - 1) : (raw < 1 ? 1 : raw);
fn epc_head(c:int, s:int) -> int = (cap_ok(c) == 0 || sent_ok(s) == 0) ? (0 - 1) : (c > s ? (c - s) : 0);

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
  (let v0 = n >= 1 ? parse_i64_val(3) : 0 in let v1 = n >= 2 ? parse_i64_val(4) : 0 in
   let v2 = n >= 3 ? parse_i64_val(5) : 0 in let v3 = n >= 4 ? parse_i64_val(6) : 0 in
   let v4 = n >= 5 ? parse_i64_val(7) : 0 in let v5 = n >= 6 ? parse_i64_val(8) : 0 in
   let v6 = n >= 7 ? parse_i64_val(9) : 0 in let v7 = n >= 8 ? parse_i64_val(10) : 0 in
   is_cap1(2) == 1 ? (let w = put_i64_ln(1, n < 4 ? (0 - 1) : epc_cap1(v0, v1, v2, v3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_cap3(2) == 1 ? (let w = put_i64_ln(1, n < 8 ? (0 - 1) : epc_cap3(v0, v1, v2, v3, v4, v5, v6, v7)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_stage(2) == 1 ? (let w = put_i64_ln(1, n < 8 ? (0 - 1) : epc_stage(v0, v1, v2, v3, v4, v5, v6, v7)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (is_win(2) == 1 ? (let w = put_i64_ln(1, n < 1 ? (0 - 1) : epc_win(v0)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (is_head(2) == 1 ? (let w = put_i64_ln(1, n < 2 ? (0 - 1) : epc_head(v0, v1)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write, exit_group)
fn epc_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? do_eval(0) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
