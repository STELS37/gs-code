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
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 20619473432041798, 7) in
  let w2 = put_u56(1, 22026848314810188, 7) in
  let w3 = put_u56(1, 22031216731703636, 7) in
  let w4 = put_u56(1, 23453963049256259, 7) in
  let w5 = put_u56(1, 34186468421365792, 7) in
  let w6 = put_u56(1, 9065688911393341, 7) in
  let w7 = put_u56(1, 17296848832263527, 7) in
  let w8 = put_u56(1, 32686492949098801, 7) in
  let w9 = put_u56(1, 15255987646723183, 7) in
  let w10 = put_u56(1, 28259013969929760, 7) in
  let w11 = put_u56(1, 667709, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 27423353874293349, 7) in
  let w2 = put_u56(1, 27423355232414825, 7) in
  let w3 = put_u56(1, 28541317775193198, 7) in
  let w4 = put_u56(1, 32407195272700782, 7) in
  let w5 = put_u56(1, 16363427936362868, 7) in
  let w6 = put_u56(1, 12422640249688098, 7) in
  let w7 = put_u56(1, 34186468421365794, 7) in
  let w8 = put_u56(1, 28259044202475615, 7) in
  let w9 = put_u56(1, 29029495867587106, 7) in
  let w10 = put_u56(1, 31630146602688885, 7) in
  let w11 = put_u56(1, 16363363243357025, 7) in
  let w12 = put_u56(1, 32773641878647089, 7) in
  let w13 = put_u56(1, 32496484656049249, 7) in
  let w14 = put_u56(1, 12444492621833317, 7) in
  let w15 = put_u56(1, 28259013969929762, 7) in
  let w16 = put_u56(1, 33059162882587170, 7) in
  let w17 = put_u56(1, 27417917471945833, 7) in
  let w18 = put_u56(1, 14674331866379570, 7) in
  let w19 = put_u56(1, 28764741936964196, 7) in
  let w20 = put_u56(1, 13622276422907954, 7) in
  let w21 = put_u56(1, 14749288729096550, 7) in
  let w22 = put_u56(1, 15260358930412130, 7) in
  let w23 = put_u56(1, 16102563449561656, 7) in
  let w24 = put_u56(1, 27640829861966946, 7) in
  let w25 = put_u56(1, 13902651921151330, 7) in
  let w26 = put_u56(1, 15869471313258034, 7) in
  let w27 = put_u56(1, 13849694219625062, 7) in
  let w28 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43774983524, 5) in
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
fn b_ok(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn age_ok(v:int) -> int = (v >= 0 && v <= 1000000000) ? 1 : 0;
fn id_ok(v:int) -> int = (v >= 0 && v <= 1000000000) ? 1 : 0;
fn st_ok(v:int) -> int = (v >= 0 && v <= 4) ? 1 : 0;

fn esf_reclaim(age:int) -> int = age_ok(age) == 0 ? (0 - 1) : (age >= 21600 ? 1 : 0);
fn esf_stale(has_row:int, stale_s:int) -> int = (b_ok(has_row) == 0 || age_ok(stale_s) == 0) ? (0 - 1) : ((has_row == 0 && stale_s >= 300) ? 1 : 0);
fn esf_scope(reply_id:int, has_ref:int, is_fact:int) -> int =
  (id_ok(reply_id) == 0 || b_ok(has_ref) == 0 || b_ok(is_fact) == 0) ? (0 - 1) :
  (has_ref == 1 ? ((reply_id > 0 || is_fact == 0) ? (0 - 1) : 2) : (reply_id > 0 ? 1 : 0));
fn esf_claim(exists:int, st:int, same_req:int, age:int, has_row:int) -> int =
  (b_ok(exists) == 0 || st_ok(st) == 0 || b_ok(same_req) == 0 || age_ok(age) == 0 || b_ok(has_row) == 0) ? (0 - 1) :
  (exists == 0 ? 0 :
   ((same_req == 1 && st == 1) ? 1 :
    (st == 2 ? 2 :
     ((st == 3 && same_req == 0 && age >= 21600) ? 3 :
      ((st == 1 && same_req == 0 && has_row == 0 && age >= 300) ? 4 : 5)))));
fn esf_desc(scope_cls:int, has_anchor:int) -> int =
  (scope_cls < 0 || scope_cls > 2 || b_ok(has_anchor) == 0) ? (0 - 1) :
  (scope_cls == 2 ? 2 : (scope_cls == 0 ? (has_anchor == 1 ? 1 : 0) : 3));

fn is_m_reclaim(ai:int) -> int =
  ((eq_u56(ai, 0, 30796639612659058, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
fn is_m_stale(ai:int) -> int =
  ((eq_u56(ai, 0, 435610023027, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn is_m_scope(ai:int) -> int =
  ((eq_u56(ai, 0, 435678045043, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn is_m_claim(ai:int) -> int =
  ((eq_u56(ai, 0, 469919427683, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn is_m_desc(ai:int) -> int =
  ((eq_u56(ai, 0, 1668506980, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn arg_ok(ac:int, idx:int) -> int = idx >= ac ? 1 : parse_i64_ok(idx);
fn arg_v(ac:int, idx:int) -> int = idx >= ac ? 0 : parse_i64_val(idx);

effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (arg_ok(ac, 3) == 0 || arg_ok(ac, 4) == 0 || arg_ok(ac, 5) == 0 ||
   arg_ok(ac, 6) == 0 || arg_ok(ac, 7) == 0 || arg_ok(ac, 8) == 0) ?
    (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = arg_v(ac, 3) in let v1 = arg_v(ac, 4) in let v2 = arg_v(ac, 5) in
   let v3 = arg_v(ac, 6) in let v4 = arg_v(ac, 7) in
   is_m_reclaim(2) == 1 ? (let r = n < 1 ? (0 - 1) : esf_reclaim(v0) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_m_stale(2) == 1 ? (let r = n < 2 ? (0 - 1) : esf_stale(v0,v1) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_m_scope(2) == 1 ? (let r = n < 3 ? (0 - 1) : esf_scope(v0,v1,v2) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (is_m_claim(2) == 1 ? (let r = n < 5 ? (0 - 1) : esf_claim(v0,v1,v2,v3,v4) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (is_m_desc(2) == 1 ? (let r = n < 2 ? (0 - 1) : esf_desc(v0,v1) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && is_eval(1) == 1 ? do_eval(ac) :
  (ac == 2 && is_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (ac == 2 && is_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
