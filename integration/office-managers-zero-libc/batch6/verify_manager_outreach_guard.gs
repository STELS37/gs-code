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
  let w1 = put_u56(1, 18381915864127814, 7) in
  let w2 = put_u56(1, 23737697433699655, 7) in
  let w3 = put_u56(1, 20089487317091666, 7) in
  let w4 = put_u56(1, 18383973001609557, 7) in
  let w5 = put_u56(1, 29680635373179731, 7) in
  let w6 = put_u56(1, 14125662948129140, 7) in
  let w7 = put_u56(1, 28273260578152503, 7) in
  let w8 = put_u56(1, 32686522980908403, 7) in
  let w9 = put_u56(1, 14974512670012527, 7) in
  let w10 = put_u56(1, 28259013969929760, 7) in
  let w11 = put_u56(1, 667709, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;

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
  let w1 = put_u56(1, 31069368791736933, 7) in
  let w2 = put_u56(1, 33054813258606433, 7) in
  let w3 = put_u56(1, 12781149997068916, 7) in
  let w4 = put_u56(1, 12422713786332519, 7) in
  let w5 = put_u56(1, 32498765033403170, 7) in
  let w6 = put_u56(1, 23453963049384482, 7) in
  let w7 = put_u56(1, 31069391640734754, 7) in
  let w8 = put_u56(1, 28555912040963955, 7) in
  let w9 = put_u56(1, 9618743294042724, 7) in
  let w10 = put_u56(1, 27426627950834288, 7) in
  let w11 = put_u56(1, 15545043106755443, 7) in
  let w12 = put_u56(1, 26854971847746092, 7) in
  let w13 = put_u56(1, 9680536099578224, 7) in
  let w14 = put_u56(1, 32195281582569530, 7) in
  let w15 = put_u56(1, 32476757587752041, 7) in
  let w16 = put_u56(1, 15536348985582963, 7) in
  let w17 = put_u56(1, 28273260578153004, 7) in
  let w18 = put_u56(1, 28555912040963955, 7) in
  let w19 = put_u56(1, 32688670615675492, 7) in
  let w20 = put_u56(1, 27426627883463791, 7) in
  let w21 = put_u56(1, 14419143199912819, 7) in
  let w22 = put_u56(1, 30515164531010613, 7) in
  let w23 = put_u56(1, 9618734853547109, 7) in
  let w24 = put_u56(1, 32474511671129459, 7) in
  let w25 = put_u56(1, 16363164865290600, 7) in
  let w26 = put_u56(1, 28540247620019746, 7) in
  let w27 = put_u56(1, 13563816884920625, 7) in
  let w28 = put_u56(1, 15825688399537465, 7) in
  let w29 = put_u56(1, 14743790348875618, 7) in
  let w30 = put_u56(1, 16156659331196468, 7) in
  let w31 = put_u56(1, 28539156648256825, 7) in
  let w32 = put_u56(1, 28202891545424947, 7) in
  let w33 = put_u56(1, 14131169146255666, 7) in
  let w34 = put_u56(1, 27975313375454821, 7) in
  let w35 = put_u56(1, 45049079088, 5) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35;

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

fn is_trans(ai:int) -> int =
  ((eq_u56(ai, 0, 495773119092, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_prep(ai:int) -> int =
  ((eq_u56(ai, 0, 1885696624, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn is_path(ai:int) -> int =
  ((eq_u56(ai, 0, 1752457584, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn bok(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn trans_ok(f:int, t:int) -> int =
  ((t == 1 && f == 0) || (t == 2 && (f == 1 || f == 3 || f == 0)) ||
   (t == 3 && f == 1) || (t == 4 && (f == 0 || f == 1 || f == 3))) ? 1 : 0;
fn og_trans(f:int, t:int, e:int) -> int =
  (f < 0 || f > 5 || t < 0 || t > 4 || bok(e) == 0) ? (0 - 1) :
  (f == 5 ? 1 : (trans_ok(f, t) == 0 ? 2 : ((t == 2 && e == 0) ? 3 : 0)));
fn og_prep(ps:int, ex:int, lv:int, cc:int) -> int =
  (ps < 0 || ps > 2 || ex < 0 || ex > 5 || bok(lv) == 0 || bok(cc) == 0) ? (0 - 1) :
  (ps != 0 ? 2 : (ex == 4 ? 1 : (ex != 5 ? 3 : (lv == 1 ? 4 : (cc == 1 ? 5 : 0)))));
fn og_path(a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (bok(a) == 0 || bok(b) == 0 || bok(c) == 0 || bok(d) == 0 || bok(e) == 0 || bok(f) == 0 || bok(g) == 0) ? (0 - 1) :
  (a == 0 ? 1 : (b == 0 ? 2 : (c == 0 ? 3 : (d == 0 ? 4 : (e == 0 ? 5 : (f == 1 ? 6 : 0))))));

effect(write, exit_group)
fn do_eval(d:int) -> int =
  let argc = cli_argc() in
  let n = argc - 3 in
  let lim = n > 7 ? 7 : n in
  let okp = (lim < 1 || parse_i64_ok(3) == 1) && (lim < 2 || parse_i64_ok(4) == 1) &&
            (lim < 3 || parse_i64_ok(5) == 1) && (lim < 4 || parse_i64_ok(6) == 1) &&
            (lim < 5 || parse_i64_ok(7) == 1) && (lim < 6 || parse_i64_ok(8) == 1) &&
            (lim < 7 || parse_i64_ok(9) == 1) in
  okp == false ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = n >= 1 ? parse_i64_val(3) : 0 in let v1 = n >= 2 ? parse_i64_val(4) : 0 in
   let v2 = n >= 3 ? parse_i64_val(5) : 0 in let v3 = n >= 4 ? parse_i64_val(6) : 0 in
   let v4 = n >= 5 ? parse_i64_val(7) : 0 in let v5 = n >= 6 ? parse_i64_val(8) : 0 in
   let v6 = n >= 7 ? parse_i64_val(9) : 0 in
   (is_trans(2) == 1 && n >= 3) ? (let w = put_i64_ln(1, og_trans(v0, v1, v2)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((is_prep(2) == 1 && n >= 4) ? (let w = put_i64_ln(1, og_prep(v0, v1, v2, v3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    ((is_path(2) == 1 && n >= 7) ? (let w = put_i64_ln(1, og_path(v0, v1, v2, v3, v4, v5, v6)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));

effect(write, exit_group)
fn og_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? do_eval(0) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
