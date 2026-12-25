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
  v >= 100000000000000000 ? (let q = v / 1000000000 in let r = v % 1000000000 in
    let w0 = put_u_9(fd, q) in let w1 = put_u1(fd, r / 100000000) in
    let w2 = put_u1(fd, (r / 10000000) % 10) in let w3 = put_u1(fd, (r / 1000000) % 10) in
    let w4 = put_u1(fd, (r / 100000) % 10) in let w5 = put_u1(fd, (r / 10000) % 10) in
    let w6 = put_u1(fd, (r / 1000) % 10) in let w7 = put_u1(fd, (r / 100) % 10) in
    let w8 = put_u1(fd, (r / 10) % 10) in let w9 = put_u1(fd, r % 10) in
    w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 1000000000 ? (let q = v / 1000000000 in let r = v % 1000000000 in
    let w0 = put_u_9(fd, q) in let w1 = put_u1(fd, r / 100000000) in
    let w2 = put_u1(fd, (r / 10000000) % 10) in let w3 = put_u1(fd, (r / 1000000) % 10) in
    let w4 = put_u1(fd, (r / 100000) % 10) in let w5 = put_u1(fd, (r / 10000) % 10) in
    let w6 = put_u1(fd, (r / 1000) % 10) in let w7 = put_u1(fd, (r / 100) % 10) in
    let w8 = put_u1(fd, (r / 10) % 10) in let w9 = put_u1(fd, r % 10) in
    w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  put_u_9(fd, v));

effect(write)
fn put_u_9(fd:int, v:int) -> int =
  v >= 100000000 ? (let w1 = put_u1(fd, v / 100000000) in
    let w2 = put_u1(fd, (v / 10000000) % 10) in let w3 = put_u1(fd, (v / 1000000) % 10) in
    let w4 = put_u1(fd, (v / 100000) % 10) in let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in let w9 = put_u1(fd, v % 10) in
    w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 10000000 ? (let w2 = put_u1(fd, v / 10000000) in
    let w3 = put_u1(fd, (v / 1000000) % 10) in let w4 = put_u1(fd, (v / 100000) % 10) in
    let w5 = put_u1(fd, (v / 10000) % 10) in let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 1000000 ? (let w3 = put_u1(fd, v / 1000000) in
    let w4 = put_u1(fd, (v / 100000) % 10) in let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in let w9 = put_u1(fd, v % 10) in
    w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 100000 ? (let w4 = put_u1(fd, v / 100000) in
    let w5 = put_u1(fd, (v / 10000) % 10) in let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 10000 ? (let w5 = put_u1(fd, v / 10000) in
    let w6 = put_u1(fd, (v / 1000) % 10) in let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in let w9 = put_u1(fd, v % 10) in
    w5 + w6 + w7 + w8 + w9) :
  (v >= 1000 ? (let w6 = put_u1(fd, v / 1000) in
    let w7 = put_u1(fd, (v / 100) % 10) in let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in w6 + w7 + w8 + w9) :
  (v >= 100 ? (let w7 = put_u1(fd, v / 100) in
    let w8 = put_u1(fd, (v / 10) % 10) in let w9 = put_u1(fd, v % 10) in
    w7 + w8 + w9) :
  (v >= 10 ? (let w8 = put_u1(fd, v / 10) in
    let w9 = put_u1(fd, v % 10) in w8 + w9) :
  put_u1(fd, v))))))));

effect(write)
fn put_i64_line(fd:int, v:int) -> int =
  let w0 = v < 0 ? sys_write_byte(fd, 45) : 0 in
  let mag = v < 0 ? (0 - v) : v in
  let w1 = put_u_rec(fd, mag) in
  let w2 = sys_write_byte(fd, 10) in
  w0 + w1 + w2;

fn eq_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 119165853969709, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_m_0(ai:int) -> int =
  ((eq_u56(ai, 0, 1919508848, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 1802396018, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 1886220131, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_3(ai:int) -> int =
  ((eq_u56(ai, 0, 125779801367912, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 22328080359971142, 7) in
  let w2 = put_u56(1, 23169318204428885, 7) in
  let w3 = put_u56(1, 18381993473819465, 7) in
  let w4 = put_u56(1, 22553544616334160, 7) in
  let w5 = put_u56(1, 32195281551577921, 7) in
  let w6 = put_u56(1, 13284519561491561, 7) in
  let w7 = put_u56(1, 32195304214245939, 7) in
  let w8 = put_u56(1, 13844183659672420, 7) in
  let w9 = put_u56(1, 30506450198732854, 7) in
  let w10 = put_u56(1, 29661963809731645, 7) in
  let w11 = put_u56(1, 11202304697708, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 32481163196637797, 7) in
  let w2 = put_u56(1, 31575110874985839, 7) in
  let w3 = put_u56(1, 31088886249908594, 7) in
  let w4 = put_u56(1, 9698171050750049, 7) in
  let w5 = put_u56(1, 33060534189498924, 7) in
  let w6 = put_u56(1, 23434235494408819, 7) in
  let w7 = put_u56(1, 27414570665255507, 7) in
  let w8 = put_u56(1, 32476757587289444, 7) in
  let w9 = put_u56(1, 12447820823160179, 7) in
  let w10 = put_u56(1, 31630133868585762, 7) in
  let w11 = put_u56(1, 16363363243357025, 7) in
  let w12 = put_u56(1, 30239187313765433, 7) in
  let w13 = put_u56(1, 28259044202475615, 7) in
  let w14 = put_u56(1, 31562770574031394, 7) in
  let w15 = put_u56(1, 32476757587290465, 7) in
  let w16 = put_u56(1, 12442323265021299, 7) in
  let w17 = put_u56(1, 34186468421365794, 7) in
  let w18 = put_u56(1, 28259044202475615, 7) in
  let w19 = put_u56(1, 29029495817320994, 7) in
  let w20 = put_u56(1, 31630146602688885, 7) in
  let w21 = put_u56(1, 16363363243357025, 7) in
  let w22 = put_u56(1, 32773641878648369, 7) in
  let w23 = put_u56(1, 32496484656049249, 7) in
  let w24 = put_u56(1, 12446695940056165, 7) in
  let w25 = put_u56(1, 28259013969929762, 7) in
  let w26 = put_u56(1, 33059162882587170, 7) in
  let w27 = put_u56(1, 27417917471945833, 7) in
  let w28 = put_u56(1, 28748080701912370, 7) in
  let w29 = put_u56(1, 15308737542895412, 7) in
  let w30 = put_u56(1, 27691627178441008, 7) in
  let w31 = put_u56(1, 13563804788077617, 7) in
  let w32 = put_u56(1, 14186114595567970, 7) in
  let w33 = put_u56(1, 14412828873352497, 7) in
  let w34 = put_u56(1, 28535849492953140, 7) in
  let w35 = put_u56(1, 13568181276063845, 7) in
  let w36 = put_u56(1, 15874956000178533, 7) in
  let w37 = put_u56(1, 15871885769193015, 7) in
  let w38 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 27415361275116900, 7) in
  let w4 = put_u56(1, 2867790002613353, 7) in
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
fn check_args_ok(argc:int) -> int =
  ((argc <= 3 || parse_i64_ok(3) == 1) &&
   (argc <= 4 || parse_i64_ok(4) == 1) &&
   (argc <= 5 || parse_i64_ok(5) == 1) &&
   (argc <= 6 || parse_i64_ok(6) == 1) &&
   (argc <= 7 || parse_i64_ok(7) == 1) &&
   (argc <= 8 || parse_i64_ok(8) == 1) &&
   (argc <= 9 || parse_i64_ok(9) == 1) &&
   (argc <= 10 || parse_i64_ok(10) == 1) &&
   (argc <= 11 || parse_i64_ok(11) == 1) &&
   (argc <= 12 || parse_i64_ok(12) == 1) &&
   (argc <= 13 || parse_i64_ok(13) == 1) &&
   (argc <= 14 || parse_i64_ok(14) == 1) &&
   (argc <= 15 || parse_i64_ok(15) == 1) &&
   (argc <= 16 || parse_i64_ok(16) == 1) &&
   (argc <= 17 || parse_i64_ok(17) == 1) &&
   (argc <= 18 || parse_i64_ok(18) == 1)) ? 1 : 0;
fn b_ok(v:int) -> int = v == 0 || v == 1 ? 1 : 0;

fn q_rank(q:int) -> int =
  q == 0 ? 0 : (q == 1 ? 5 : (q == 2 ? 20 : (q == 3 ? 10 : (q == 4 ? 10 :
  (q == 5 ? 35 : (q == 6 ? 40 : (q == 7 ? 45 : (q == 8 ? 50 : (q == 9 ? 60 : (0 - 1))))))))));

fn c_max_age(c:int) -> int =
  c == 0 ? 1209600 : (c == 1 || c == 2 || c == 5 ? 7776000 : (c == 3 ? 3888000 : 2592000));

fn c_st_firm(c:int, st:int) -> int =
  c == 0 ? (st >= 1 && st <= 4 ? 1 : 0) :
  (c == 1 || c == 2 || c == 3 || c == 5 ? (st == 1 || st == 2 ? 1 : 0) :
   (c == 4 || c == 6 ? (st >= 1 && st <= 3 ? 1 : 0) :
    (st == 1 || st == 2 || st == 3 || st == 5 ? 1 : 0)));

fn rps_hdr_at(off:int) -> int =
  let s_ok = parse_i64_val(off + 0) in let imm = parse_i64_val(off + 1) in
  let h_id = parse_i64_val(off + 2) in let h_reg = parse_i64_val(off + 3) in
  let r_ok = parse_i64_val(off + 4) in let c_rub = parse_i64_val(off + 5) in
  let b_ok_v = parse_i64_val(off + 6) in let cr_s = parse_i64_val(off + 7) in
  let now_s = parse_i64_val(off + 8) in
  b_ok(s_ok) == 0 || b_ok(imm) == 0 || b_ok(h_id) == 0 || b_ok(h_reg) == 0 ||
  b_ok(r_ok) == 0 || b_ok(c_rub) == 0 || b_ok(b_ok_v) == 0 || cr_s <= 0 || now_s <= 0 ? (0 - 1) :
  (s_ok == 0 ? 1 : (imm == 0 ? 2 : (h_id == 0 ? 3 : (h_reg == 0 ? 4 :
   (r_ok == 0 ? 5 : (c_rub == 0 ? 6 : (b_ok_v == 0 ? 7 : (cr_s > now_s + 600 ? 8 : 0))))))));

fn rps_comp_at(off:int) -> int =
  let cid = parse_i64_val(off + 0) in let st_v = parse_i64_val(off + 1) in
  let u_ok = parse_i64_val(off + 2) in let r_ok = parse_i64_val(off + 3) in
  let src_ok = parse_i64_val(off + 4) in let q = parse_i64_val(off + 5) in
  let st = parse_i64_val(off + 6) in let t_ok = parse_i64_val(off + 7) in
  let amt = parse_i64_val(off + 8) in let obs = parse_i64_val(off + 9) in
  let vu = parse_i64_val(off + 10) in let is_rub = parse_i64_val(off + 11) in
  let fx_ok = parse_i64_val(off + 12) in let fx_obs = parse_i64_val(off + 13) in
  let now_s = parse_i64_val(off + 14) in
  cid < 0 || cid > 7 || b_ok(st_v) == 0 || b_ok(u_ok) == 0 || b_ok(r_ok) == 0 ||
  b_ok(src_ok) == 0 || q < 0 || q > 9 || st < 0 || st > 7 || b_ok(t_ok) == 0 ||
  amt < 0 || amt > 1000000000 || obs <= 0 || obs > 2147483647 ||
  vu < 0 || vu > 2147483647 || b_ok(is_rub) == 0 || b_ok(fx_ok) == 0 ||
  fx_obs < 0 || fx_obs > 2147483647 || now_s <= 0 || now_s > 2147483647 ? (0 - 1) :
  (u_ok == 0 ? 101 : (r_ok == 0 ? 102 : (src_ok == 0 ? 103 :
   ((st_v == 0 && amt != 0) || (st_v == 1 && amt <= 0) ? 104 :
    (obs > now_s + 600 ? 105 :
     (vu > 0 && vu <= obs ? 106 :
      (is_rub == 0 && (fx_ok == 0 || fx_obs <= 0) ? 107 :
       ((q < 5 ? 1 : 0) |
        (c_st_firm(cid, st) == 0 ? 2 : 0) |
        (t_ok == 0 ? 4 : 0) |
        (now_s >= obs + c_max_age(cid) ? 8 : 0) |
        (vu > 0 && now_s >= vu ? 16 : 0) |
        (is_rub == 0 && now_s >= fx_obs + 172800 ? 32 : 0)))))))));

fn rps_pair_at(off:int) -> int =
  let now_s = parse_i64_val(off + 0) in let oa = parse_i64_val(off + 1) in
  let mha = parse_i64_val(off + 2) in let qa = parse_i64_val(off + 3) in
  let ob = parse_i64_val(off + 4) in let mhb = parse_i64_val(off + 5) in
  let qb = parse_i64_val(off + 6) in
  now_s <= 0 || now_s > 2147483647 || oa <= 0 || oa > 2147483647 ||
  ob <= 0 || ob > 2147483647 || mha <= 0 || mha > 87600 ||
  mhb <= 0 || mhb > 87600 || qa < 0 || qa > 9 || qb < 0 || qb > 9 ? (0 - 1) :
  (let fa = now_s < oa + mha * 3600 ? 1 : 0 in
   let fb = now_s < ob + mhb * 3600 ? 1 : 0 in
   fa != fb ? (fa > fb ? 0 : 1) :
   (let ra = q_rank(qa) in let rb = q_rank(qb) in
    ra != rb ? (ra > rb ? 0 : 1) : (oa >= ob ? 0 : 1)));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_missing(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (eq_m_3(2) == 1 ? (let v = argc < 12 ? (0 - 1) : rps_hdr_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_2(2) == 1 ? (let v = argc < 18 ? (0 - 1) : rps_comp_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = argc < 4 ? (0 - 1) : q_rank(parse_i64_val(3)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = argc < 10 ? (0 - 1) : rps_pair_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
