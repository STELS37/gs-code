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
  let w1 = put_u56(1, 23453980182927686, 7) in
  let w2 = put_u56(1, 20652480254135877, 7) in
  let w3 = put_u56(1, 25143946851009860, 7) in
  let w4 = put_u56(1, 25125255019188319, 7) in
  let w5 = put_u56(1, 31560739642757152, 7) in
  let w6 = put_u56(1, 15548715572490849, 7) in
  let w7 = put_u56(1, 9063490021962546, 7) in
  let w8 = put_u56(1, 17296848832263527, 7) in
  let w9 = put_u56(1, 32686514423936561, 7) in
  let w10 = put_u56(1, 14415960763102319, 7) in
  let w11 = put_u56(1, 28548172509225017, 7) in
  let w12 = put_u56(1, 170933604, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43858869604, 5) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 32481141721801317, 7) in
  let w2 = put_u56(1, 12792153804531059, 7) in
  let w3 = put_u56(1, 32767046087697513, 7) in
  let w4 = put_u56(1, 27981937141362041, 7) in
  let w5 = put_u56(1, 27431110584312441, 7) in
  let w6 = put_u56(1, 22555631218292084, 7) in
  let w7 = put_u56(1, 31562770341385025, 7) in
  let w8 = put_u56(1, 31630172640342625, 7) in
  let w9 = put_u56(1, 16363363243357025, 7) in
  let w10 = put_u56(1, 33045968743248439, 7) in
  let w11 = put_u56(1, 27426628001100385, 7) in
  let w12 = put_u56(1, 13856193246491507, 7) in
  let w13 = put_u56(1, 27431094779522102, 7) in
  let w14 = put_u56(1, 28555912040963948, 7) in
  let w15 = put_u56(1, 12447791107940964, 7) in
  let w16 = put_u56(1, 28259013969929762, 7) in
  let w17 = put_u56(1, 33059162882587170, 7) in
  let w18 = put_u56(1, 27417917471945833, 7) in
  let w19 = put_u56(1, 15800231773222194, 7) in
  let w20 = put_u56(1, 15590182374237489, 7) in
  let w21 = put_u56(1, 14698508539278647, 7) in
  let w22 = put_u56(1, 13620978523726645, 7) in
  let w23 = put_u56(1, 27364869622752870, 7) in
  let w24 = put_u56(1, 13567292217963575, 7) in
  let w25 = put_u56(1, 27694938651256166, 7) in
  let w26 = put_u56(1, 13567119747723621, 7) in
  let w27 = put_u56(1, 28209290194346849, 7) in
  let w28 = put_u56(1, 14413740077429049, 7) in
  let w29 = put_u56(1, 687394, 3) in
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

fn is_owner(ai:int) -> int =
  ((eq_u56(ai, 0, 491328010095, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_elig(ai:int) -> int =
  ((eq_u56(ai, 0, 30507502330801253, 7) == 1) && (eq_u56(ai, 7, 101, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn is_vis(ai:int) -> int =
  ((eq_u56(ai, 0, 28548142579542390, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
fn bok(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn id_owner(eo:int) -> int = (eo < 0 || eo > 2) ? (0 - 1) : (eo == 1 ? 1 : 0);
fn id_elig(eo:int, to:int, st:int, ip:int, act:int, ch:int) -> int =
  (eo < 0 || eo > 2 || to < 0 || to > 2 || st < 0 || st > 7 || bok(ip) == 0 || bok(act) == 0 || bok(ch) == 0) ? (0 - 1) :
  (to == 2 ? 0 : ((eo == 1 ? 1 : 0) != to ? 0 :
   ((act == 1 && st >= 1 && st <= 5 && (st != 5 || ip != 1 || to != 0)) ? 0 : (ch == 0 ? 0 : 1))));
fn id_vis(to:int, ov:int, hs:int, rs:int, st:int) -> int =
  (to < 0 || to > 2 || bok(ov) == 0 || bok(hs) == 0 || bok(rs) == 0 || st < 0 || st > 7) ? (0 - 1) :
  ((ov == 0 || to != 0 || hs == 0) ? 1 : ((rs == 1 && !((st >= 1 && st <= 4) || st == 6)) ? 1 : 0));

effect(write, exit_group)
fn do_eval(d:int) -> int =
  let argc = cli_argc() in
  let n = argc - 3 in
  let lim = n > 6 ? 6 : n in
  let okp = (lim < 1 || parse_i64_ok(3) == 1) && (lim < 2 || parse_i64_ok(4) == 1) &&
            (lim < 3 || parse_i64_ok(5) == 1) && (lim < 4 || parse_i64_ok(6) == 1) &&
            (lim < 5 || parse_i64_ok(7) == 1) && (lim < 6 || parse_i64_ok(8) == 1) in
  okp == false ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = n >= 1 ? parse_i64_val(3) : 0 in let v1 = n >= 2 ? parse_i64_val(4) : 0 in
   let v2 = n >= 3 ? parse_i64_val(5) : 0 in let v3 = n >= 4 ? parse_i64_val(6) : 0 in
   let v4 = n >= 5 ? parse_i64_val(7) : 0 in let v5 = n >= 6 ? parse_i64_val(8) : 0 in
   is_owner(2) == 1 ? (let w = put_i64_ln(1, n < 1 ? (0 - 1) : id_owner(v0)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_elig(2) == 1 ? (let w = put_i64_ln(1, n < 6 ? (0 - 1) : id_elig(v0, v1, v2, v3, v4, v5)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_vis(2) == 1 ? (let w = put_i64_ln(1, n < 5 ? (0 - 1) : id_vis(v0, v1, v2, v3, v4)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));

effect(write, exit_group)
fn mip_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? do_eval(0) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
