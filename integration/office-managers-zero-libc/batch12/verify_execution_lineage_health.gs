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
  let w1 = put_u56(1, 18935068862929222, 7) in
  let w2 = put_u56(1, 21496888172303445, 7) in
  let w3 = put_u56(1, 26816295127567945, 7) in
  let w4 = put_u56(1, 9086726148539720, 7) in
  let w5 = put_u56(1, 27426356880163152, 7) in
  let w6 = put_u56(1, 13291160587233650, 7) in
  let w7 = put_u56(1, 28273260578152504, 7) in
  let w8 = put_u56(1, 32686514390842739, 7) in
  let w9 = put_u56(1, 14690838670046319, 7) in
  let w10 = put_u56(1, 28259013969929760, 7) in
  let w11 = put_u56(1, 667709, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 171326820, 4) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 28561348409041509, 7) in
  let w2 = put_u56(1, 12787798741644643, 7) in
  let w3 = put_u56(1, 28542640658999660, 7) in
  let w4 = put_u56(1, 29401406417233965, 7) in
  let w5 = put_u56(1, 32758250074156066, 7) in
  let w6 = put_u56(1, 18383981420639093, 7) in
  let w7 = put_u56(1, 27426364812579667, 7) in
  let w8 = put_u56(1, 27426628102809970, 7) in
  let w9 = put_u56(1, 15826518083466099, 7) in
  let w10 = put_u56(1, 28273260578153004, 7) in
  let w11 = put_u56(1, 28555912040963955, 7) in
  let w12 = put_u56(1, 32688670582121060, 7) in
  let w13 = put_u56(1, 27426627883463791, 7) in
  let w14 = put_u56(1, 13856193246491507, 7) in
  let w15 = put_u56(1, 30515164531010612, 7) in
  let w16 = put_u56(1, 9618734853547109, 7) in
  let w17 = put_u56(1, 32474511671129459, 7) in
  let w18 = put_u56(1, 16363164865290600, 7) in
  let w19 = put_u56(1, 15818880822949922, 7) in
  let w20 = put_u56(1, 16106961513100386, 7) in
  let w21 = put_u56(1, 15539828227978801, 7) in
  let w22 = put_u56(1, 13900457162454626, 7) in
  let w23 = put_u56(1, 27647654567700016, 7) in
  let w24 = put_u56(1, 15874079829877554, 7) in
  let w25 = put_u56(1, 27973982656947302, 7) in
  let w26 = put_u56(1, 28766768476796262, 7) in
  let w27 = put_u56(1, 15536533917688934, 7) in
  let w28 = put_u56(1, 45049078881, 5) in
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

fn is_sold(ai:int) -> int =
  ((eq_u56(ai, 0, 1684828019, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn is_grace(ai:int) -> int =
  ((eq_u56(ai, 0, 435459027559, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_mask(ai:int) -> int =
  ((eq_u56(ai, 0, 1802723693, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn is_ok(ai:int) -> int =
  ((eq_u56(ai, 0, 27503, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;
fn bok(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn vlin(n:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int, v10:int) -> int =
  (n >= 11 && bok(v0) == 1 && bok(v1) == 1 && bok(v2) == 1 && bok(v3) == 1 && bok(v4) == 1 &&
   bok(v5) == 1 && bok(v6) == 1 && bok(v7) == 1 && bok(v8) == 1 && bok(v9) == 1 &&
   v10 >= 0 && v10 <= 86400) ? 1 : 0;

fn l_mask(v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int) -> int =
  (v0 == 1 || v1 == 1 || v2 == 0) ? 0 :
  (v3 == 1 ?
    ((v4 == 0 ? 1 : 0) + (v5 == 0 ? 2 : 0) + ((v5 == 1 && v4 == 1 && v6 == 0) ? 4 : 0) +
     (v7 == 0 ? 8 : 0) + (v8 == 1 ? 16 : 0)) :
    ((v4 == 0 ? 1 : 0) + (v9 == 0 ? 32 : 0)));

effect(write, exit_group)
fn do_eval(d:int) -> int =
  let argc = cli_argc() in
  let n = argc - 3 in
  let lim = n > 11 ? 11 : n in
  let okp = (lim < 1 || parse_i64_ok(3) == 1) && (lim < 2 || parse_i64_ok(4) == 1) &&
            (lim < 3 || parse_i64_ok(5) == 1) && (lim < 4 || parse_i64_ok(6) == 1) &&
            (lim < 5 || parse_i64_ok(7) == 1) && (lim < 6 || parse_i64_ok(8) == 1) &&
            (lim < 7 || parse_i64_ok(9) == 1) && (lim < 8 || parse_i64_ok(10) == 1) &&
            (lim < 9 || parse_i64_ok(11) == 1) && (lim < 10 || parse_i64_ok(12) == 1) &&
            (lim < 11 || parse_i64_ok(13) == 1) in
  okp == false ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = n >= 1 ? parse_i64_val(3) : 0 in let v1 = n >= 2 ? parse_i64_val(4) : 0 in
   let v2 = n >= 3 ? parse_i64_val(5) : 0 in let v3 = n >= 4 ? parse_i64_val(6) : 0 in
   let v4 = n >= 5 ? parse_i64_val(7) : 0 in let v5 = n >= 6 ? parse_i64_val(8) : 0 in
   let v6 = n >= 7 ? parse_i64_val(9) : 0 in let v7 = n >= 8 ? parse_i64_val(10) : 0 in
   let v8 = n >= 9 ? parse_i64_val(11) : 0 in let v9 = n >= 10 ? parse_i64_val(12) : 0 in
   let v10 = n >= 11 ? parse_i64_val(13) : 0 in
   let vl = vlin(n, v0, v1, v2, v3, v4, v5, v6, v7, v8, v9, v10) in
   is_sold(2) == 1 ? (let w = put_i64_ln(1, vl == 0 ? (0 - 1) : ((v0 == 1 || v1 == 1) ? 0 : (v2 == 1 ? 1 : 0))) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_grace(2) == 1 ? (let w = put_i64_ln(1, vl == 0 ? (0 - 1) : ((v9 == 1 && v10 <= 180) ? 1 : 0)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_mask(2) == 1 ? (let w = put_i64_ln(1, vl == 0 ? (0 - 1) : l_mask(v0, v1, v2, v3, v4, v5, v6, v7, v8, v9)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (is_ok(2) == 1 ? (let w = put_i64_ln(1, vl == 0 ? (0 - 1) : (l_mask(v0, v1, v2, v3, v4, v5, v6, v7, v8, v9) == 0 ? 1 : 0)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))));

effect(write, exit_group)
fn elh_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? do_eval(0) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
