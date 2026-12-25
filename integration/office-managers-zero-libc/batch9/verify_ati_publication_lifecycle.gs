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
  let w1 = put_u56(1, 26820749010360646, 7) in
  let w2 = put_u56(1, 18369855577281872, 7) in
  let w3 = put_u56(1, 20631645519300948, 7) in
  let w4 = put_u56(1, 19505625537135942, 7) in
  let w5 = put_u56(1, 31560739642757152, 7) in
  let w6 = put_u56(1, 14141340688937569, 7) in
  let w7 = put_u56(1, 33045960337796919, 7) in
  let w8 = put_u56(1, 13564938880840289, 7) in
  let w9 = put_u56(1, 32773641845354799, 7) in
  let w10 = put_u56(1, 28745869079440481, 7) in
  let w11 = put_u56(1, 13578300289739105, 7) in
  let w12 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12;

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
  let w1 = put_u56(1, 29682833089503845, 7) in
  let w2 = put_u56(1, 27981936923602989, 7) in
  let w3 = put_u56(1, 30449249823585377, 7) in
  let w4 = put_u56(1, 30508670494533225, 7) in
  let w5 = put_u56(1, 27431110584312421, 7) in
  let w6 = put_u56(1, 22555631218292084, 7) in
  let w7 = put_u56(1, 31562770341385025, 7) in
  let w8 = put_u56(1, 31630172640342625, 7) in
  let w9 = put_u56(1, 16363363243357025, 7) in
  let w10 = put_u56(1, 27432158556337970, 7) in
  let w11 = put_u56(1, 32476757587354738, 7) in
  let w12 = put_u56(1, 13564924636980595, 7) in
  let w13 = put_u56(1, 30506450198733356, 7) in
  let w14 = put_u56(1, 28259044202475615, 7) in
  let w15 = put_u56(1, 28748020924496418, 7) in
  let w16 = put_u56(1, 16363363242895713, 7) in
  let w17 = put_u56(1, 32767050462145584, 7) in
  let w18 = put_u56(1, 14973567711272805, 7) in
  let w19 = put_u56(1, 15026154112688694, 7) in
  let w20 = put_u56(1, 14183911347282484, 7) in
  let w21 = put_u56(1, 28210385478038884, 7) in
  let w22 = put_u56(1, 16105874816185144, 7) in
  let w23 = put_u56(1, 15026150941472821, 7) in
  let w24 = put_u56(1, 13573713247364661, 7) in
  let w25 = put_u56(1, 14465394880636469, 7) in
  let w26 = put_u56(1, 13618767450944569, 7) in
  let w27 = put_u56(1, 14689703926247990, 7) in
  let w28 = put_u56(1, 35222001122947893, 7) in
  let w29 = put_u56(1, 10, 1) in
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

fn is_cls(ai:int) -> int =
  ((eq_u56(ai, 0, 495857003619, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_mrg(ai:int) -> int =
  ((eq_u56(ai, 0, 435527247213, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_act(ai:int) -> int =
  ((eq_u56(ai, 0, 111559249781601, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_tgt(ai:int) -> int =
  ((eq_u56(ai, 0, 127978876068212, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_prv(ai:int) -> int =
  ((eq_u56(ai, 0, 1987015280, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn bok(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn cok(v:int) -> int = (v >= 0 && v <= 2) ? 1 : 0;
fn a_cls(sc:int) -> int = (sc < 0 || sc > 10) ? (0 - 1) : ((sc == 1 || sc == 2) ? 1 : (sc >= 3 ? 2 : 0));
fn a_mrg(a:int, b:int) -> int = (cok(a) == 0 || cok(b) == 0) ? (0 - 1) : (a >= b ? a : b);
fn a_act(ia:int, hp:int, ip:int, hi:int) -> int =
  (cok(ia) == 0 || bok(hp) == 0 || bok(ip) == 0 || bok(hi) == 0) ? (0 - 1) :
  (ia != 0 ? 0 : (hp == 1 ? ip : hi));
fn a_tgt(c:int, p:int, g:int, d:int) -> int =
  (cok(c) == 0 || cok(p) == 0 || bok(g) == 0 || bok(d) == 0) ? (0 - 1) :
  (c >= 1 ? 2 : (p >= 1 ? ((g == 1 || d == 1) ? 2 : 1) : 0));
fn a_prv(ta:int, hi:int, cur:int) -> int =
  (bok(ta) == 0 || bok(hi) == 0 || cur < 0 || cur > 3) ? (0 - 1) :
  (cur == 2 ? 4 : (cur == 3 ? 5 : ((ta == 1 && cur == 1) ? 3 : ((ta == 1 && hi == 1) ? 2 : (ta == 1 ? 1 : 0)))));

effect(write, exit_group)
fn do_eval(d:int) -> int =
  let argc = cli_argc() in
  let n = argc - 3 in
  let lim = n > 5 ? 5 : n in
  let okp = (lim < 1 || parse_i64_ok(3) == 1) && (lim < 2 || parse_i64_ok(4) == 1) &&
            (lim < 3 || parse_i64_ok(5) == 1) && (lim < 4 || parse_i64_ok(6) == 1) &&
            (lim < 5 || parse_i64_ok(7) == 1) in
  okp == false ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = n >= 1 ? parse_i64_val(3) : 0 in let v1 = n >= 2 ? parse_i64_val(4) : 0 in
   let v2 = n >= 3 ? parse_i64_val(5) : 0 in let v3 = n >= 4 ? parse_i64_val(6) : 0 in
   is_cls(2) == 1 ? (let w = put_i64_ln(1, n < 1 ? (0 - 1) : a_cls(v0)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_mrg(2) == 1 ? (let w = put_i64_ln(1, n < 2 ? (0 - 1) : a_mrg(v0, v1)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_act(2) == 1 ? (let w = put_i64_ln(1, n < 4 ? (0 - 1) : a_act(v0, v1, v2, v3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (is_tgt(2) == 1 ? (let w = put_i64_ln(1, n < 4 ? (0 - 1) : a_tgt(v0, v1, v2, v3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (is_prv(2) == 1 ? (let w = put_i64_ln(1, n < 3 ? (0 - 1) : a_prv(v0, v1, v2)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write, exit_group)
fn apl_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? do_eval(0) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
