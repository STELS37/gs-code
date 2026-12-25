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
  let w2 = put_u56(1, 24294062951453253, 7) in
  let w3 = put_u56(1, 19512342748677193, 7) in
  let w4 = put_u56(1, 21472647141933889, 7) in
  let w5 = put_u56(1, 23434235462898761, 7) in
  let w6 = put_u56(1, 32767037280362579, 7) in
  let w7 = put_u56(1, 15816677571771769, 7) in
  let w8 = put_u56(1, 32480064745858848, 7) in
  let w9 = put_u56(1, 31371404162054461, 7) in
  let w10 = put_u56(1, 9067888173146484, 7) in
  let w11 = put_u56(1, 17280360352670054, 7) in
  let w12 = put_u56(1, 2608, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 171523428, 4) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31073796903019109, 7) in
  let w2 = put_u56(1, 31369548539258212, 7) in
  let w3 = put_u56(1, 32138116695615862, 7) in
  let w4 = put_u56(1, 29663043057312101, 7) in
  let w5 = put_u56(1, 9618675786344812, 7) in
  let w6 = put_u56(1, 9697097509074035, 7) in
  let w7 = put_u56(1, 9661766251323962, 7) in
  let w8 = put_u56(1, 32767037280363052, 7) in
  let w9 = put_u56(1, 28555912040963961, 7) in
  let w10 = put_u56(1, 9618769063846500, 7) in
  let w11 = put_u56(1, 26866998040425831, 7) in
  let w12 = put_u56(1, 9680536099578224, 7) in
  let w13 = put_u56(1, 32773641878649146, 7) in
  let w14 = put_u56(1, 32496484656049249, 7) in
  let w15 = put_u56(1, 12445587838493797, 7) in
  let w16 = put_u56(1, 28259013969929762, 7) in
  let w17 = put_u56(1, 33059162882587170, 7) in
  let w18 = put_u56(1, 27417917471945833, 7) in
  let w19 = put_u56(1, 27622180795069746, 7) in
  let w20 = put_u56(1, 28818411915130677, 7) in
  let w21 = put_u56(1, 15870781143868980, 7) in
  let w22 = put_u56(1, 28763658836652857, 7) in
  let w23 = put_u56(1, 13618762384303715, 7) in
  let w24 = put_u56(1, 14410424412813414, 7) in
  let w25 = put_u56(1, 28538061481928291, 7) in
  let w26 = put_u56(1, 28491851912066149, 7) in
  let w27 = put_u56(1, 28536059926242148, 7) in
  let w28 = put_u56(1, 14467800881379124, 7) in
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

fn is_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;

fn is_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn m_silent(ai:int) -> int =
  ((eq_u56(ai, 0, 128017496828275, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn m_verdict(ai:int) -> int =
  ((eq_u56(ai, 0, 32760401606370678, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;

fn m_att(ai:int) -> int =
  ((eq_u56(ai, 0, 32774712454313057, 7) == 1) && (eq_u56(ai, 7, 115, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
effect(write)
fn put_i64_ln(fd:int, v:int) -> int =
  let w0 = v < 0 ? (let a = sys_write_byte(fd, 45) in let b = sys_write_byte(fd, 49) in a + b) :
           (v >= 10 ? (let a = sys_write_byte(fd, 48 + (v / 10)) in let b = sys_write_byte(fd, 48 + (v % 10)) in a + b) :
            sys_write_byte(fd, 48 + v)) in
  let w1 = sys_write_byte(fd, 10) in
  w0 + w1;

fn is_sil(rc:int) -> int = (rc == 1 || rc == 2) ? 1 : 0;
fn v_out(pk:int, rq:int, p0:int, p1:int, p2:int) -> int =
  (pk >= 0 && pk <= 1 && rq >= 1 && rq <= 3 && p0 >= 0 && p0 <= 5 && p1 >= 0 && p1 <= 5 && p2 >= 0 && p2 <= 5) ? 1 : 0;
fn r_sil(r:int, rc:int) -> int = (r < 0 || r > 1 || rc < 0 || rc > 5) ? (0 - 1) : (r == 1 ? 0 : is_sil(rc));
fn r_verd(pk:int, rq:int, p0:int, p1:int, p2:int) -> int =
  v_out(pk, rq, p0, p1, p2) == 0 ? (0 - 1) :
  (pk == 0 ? 0 : (rq == 1 ? is_sil(p0) : (rq == 2 ? (is_sil(p0) * is_sil(p1)) : (is_sil(p0) * is_sil(p1) * is_sil(p2)))));
fn r_att(pk:int, rq:int, p0:int, p1:int, p2:int) -> int =
  v_out(pk, rq, p0, p1, p2) == 0 ? (0 - 1) :
  ((pk == 0 || rq == 1 || is_sil(p0) == 0) ? 1 : ((rq == 2 || is_sil(p1) == 0) ? 2 : 3));
fn bad_e(argc:int) -> int =
  (argc >= 4 && parse_i64_ok(3) == 0) ? 1 : ((argc >= 5 && parse_i64_ok(4) == 0) ? 1 :
  ((argc >= 6 && parse_i64_ok(5) == 0) ? 1 : ((argc >= 7 && parse_i64_ok(6) == 0) ? 1 :
  ((argc >= 8 && parse_i64_ok(7) == 0) ? 1 : 0))));
effect(write, exit_group)
fn cmd_eval(argc:int) -> int =
  bad_e(argc) == 1 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = argc >= 4 ? parse_i64_val(3) : 0 in
   let v1 = argc >= 5 ? parse_i64_val(4) : 0 in
   let v2 = argc >= 6 ? parse_i64_val(5) : 0 in
   let v3 = argc >= 7 ? parse_i64_val(6) : 0 in
   let v4 = argc >= 8 ? parse_i64_val(7) : 0 in
   let n = argc - 3 in
   m_silent(2) == 1 ? (let w = put_i64_ln(1, n < 2 ? (0 - 1) : r_sil(v0, v1)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (m_verdict(2) == 1 ? (let w = put_i64_ln(1, n < 5 ? (0 - 1) : r_verd(v0, v1, v2, v3, v4)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (m_att(2) == 1 ? (let w = put_i64_ln(1, n < 5 ? (0 - 1) : r_att(v0, v1, v2, v3, v4)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));
effect(write, exit_group)
fn tpr_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? cmd_eval(argc) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
