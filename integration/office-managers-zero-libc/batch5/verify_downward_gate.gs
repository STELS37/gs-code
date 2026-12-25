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
  ((eq_u56(ai, 0, 1702260589, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 7561839, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 1886351972, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_3(ai:int) -> int =
  ((eq_u56(ai, 0, 1752462689, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 22051046144563526, 7) in
  let w2 = put_u56(1, 18374347979899223, 7) in
  let w3 = put_u56(1, 23453963049256276, 7) in
  let w4 = put_u56(1, 34186468421365792, 7) in
  let w5 = put_u56(1, 9070086958166589, 7) in
  let w6 = put_u56(1, 17296848832263527, 7) in
  let w7 = put_u56(1, 32686492949098801, 7) in
  let w8 = put_u56(1, 13568237298087023, 7) in
  let w9 = put_u56(1, 28259013969929760, 7) in
  let w10 = put_u56(1, 667709, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 33617998090216037, 7) in
  let w2 = put_u56(1, 29041832040167278, 7) in
  let w3 = put_u56(1, 32407195272705121, 7) in
  let w4 = put_u56(1, 16363427936362868, 7) in
  let w5 = put_u56(1, 12422640249688098, 7) in
  let w6 = put_u56(1, 31630099626680610, 7) in
  let w7 = put_u56(1, 16363363243357025, 7) in
  let w8 = put_u56(1, 31647734488509497, 7) in
  let w9 = put_u56(1, 28259044202475615, 7) in
  let w10 = put_u56(1, 27706740278901282, 7) in
  let w11 = put_u56(1, 28555912040963955, 7) in
  let w12 = put_u56(1, 30718345761923684, 7) in
  let w13 = put_u56(1, 32476757586441839, 7) in
  let w14 = put_u56(1, 12446721311532403, 7) in
  let w15 = put_u56(1, 34186468421365794, 7) in
  let w16 = put_u56(1, 28259044202475615, 7) in
  let w17 = put_u56(1, 29029495934695970, 7) in
  let w18 = put_u56(1, 31630146602688885, 7) in
  let w19 = put_u56(1, 16363363243357025, 7) in
  let w20 = put_u56(1, 32773641878647089, 7) in
  let w21 = put_u56(1, 32496484656049249, 7) in
  let w22 = put_u56(1, 12437899847033957, 7) in
  let w23 = put_u56(1, 28259013969929762, 7) in
  let w24 = put_u56(1, 33059162882587170, 7) in
  let w25 = put_u56(1, 27417917471945833, 7) in
  let w26 = put_u56(1, 28748080701912370, 7) in
  let w27 = put_u56(1, 15309841251906614, 7) in
  let w28 = put_u56(1, 14979954222719792, 7) in
  let w29 = put_u56(1, 14131156261351986, 7) in
  let w30 = put_u56(1, 14463393405821493, 7) in
  let w31 = put_u56(1, 16156460974487088, 7) in
  let w32 = put_u56(1, 16102773933355061, 7) in
  let w33 = put_u56(1, 27646537906991158, 7) in
  let w34 = put_u56(1, 16100373788242533, 7) in
  let w35 = put_u56(1, 14977982816347234, 7) in
  let w36 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36;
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
fn min2(a:int, b:int) -> int = a < b ? a : b;
fn b_ok(v:int) -> int = v == 0 || v == 1 ? 1 : 0;

fn dg_auth_at(off:int) -> int =
  let decl = parse_i64_val(off + 0) in let ceil = parse_i64_val(off + 1) in
  let side_ok = parse_i64_val(off + 2) in let reg = parse_i64_val(off + 3) in
  let prof = parse_i64_val(off + 4) in
  decl < 0 || decl > 3 || ceil < 0 || ceil > 3 || b_ok(side_ok) == 0 || b_ok(reg) == 0 || prof < (0 - 1) || prof > 3 ? (0 - 1) :
  (reg == 0 ? 10 : (side_ok == 0 ? 11 : (decl > ceil ? 12 :
    (prof == (0 - 1) ? min2(decl, ceil) : min2(min2(decl, ceil), prof)))));

fn dg_drop_at(off:int) -> int =
  let cur = parse_i64_val(off + 0) in let prop = parse_i64_val(off + 1) in
  cur <= 0 || prop <= 0 ? (0 - 1) : (prop >= cur ? 0 : (((cur - prop) * 10000) / cur));

fn dg_obs_at(off:int) -> int =
  let cur = parse_i64_val(off + 0) in let sup_bp = parse_i64_val(off + 1) in
  let side_m = parse_i64_val(off + 2) in let active = parse_i64_val(off + 3) in
  let conf_bp = parse_i64_val(off + 4) in let min_conf = parse_i64_val(off + 5) in
  let curr_m = parse_i64_val(off + 6) in let unit_m = parse_i64_val(off + 7) in
  let norm_ok = parse_i64_val(off + 8) in let norm_amt = parse_i64_val(off + 9) in
  let auth_ok = parse_i64_val(off + 10) in let auth_rank = parse_i64_val(off + 11) in
  cur <= 0 || sup_bp <= 0 || sup_bp > 10000 || b_ok(side_m) == 0 || b_ok(active) == 0 ||
  conf_bp < 0 || conf_bp > 10000 || min_conf <= 0 || min_conf > 10000 ||
  b_ok(curr_m) == 0 || b_ok(unit_m) == 0 || b_ok(norm_ok) == 0 || b_ok(auth_ok) == 0 ||
  auth_rank < 0 || auth_rank > 3 ? (0 - 1) :
  (let mask = (side_m == 0 ? 2 : 0) + (active == 0 ? 4 : 0) + (conf_bp < min_conf ? 8 : 0) +
              (curr_m == 0 ? 16 : 0) + (unit_m == 0 ? 32 : 0) +
              ((norm_ok == 0 || norm_amt <= 0) ? 64 : 0) + (auth_ok == 0 ? 128 : 0) +
              (auth_rank < 2 ? 256 : 0) in
   mask > 0 ? mask : ((norm_amt * 10000 <= cur * sup_bp) ? 0 : 1));

fn dg_move_at(off:int) -> int =
  let cur = parse_i64_val(off + 0) in let prop = parse_i64_val(off + 1) in
  let pol_pres = parse_i64_val(off + 2) in let pol_ok = parse_i64_val(off + 3) in
  let max_drop = parse_i64_val(off + 4) in let min_indep = parse_i64_val(off + 5) in
  let min_qual = parse_i64_val(off + 6) in let min_strong = parse_i64_val(off + 7) in
  let indep = parse_i64_val(off + 8) in let qual = parse_i64_val(off + 9) in
  let strong = parse_i64_val(off + 10) in let pin_ok = parse_i64_val(off + 11) in
  b_ok(pol_pres) == 0 || b_ok(pol_ok) == 0 || b_ok(pin_ok) == 0 ||
  indep < 0 || qual < 0 || strong < 0 || max_drop < 0 || max_drop > 10000 ||
  min_indep < 0 || min_qual < 0 || min_strong < 0 ? (0 - 1) :
  (cur <= 0 || prop <= 0 ? 2 : (prop >= cur ? 1 : (pol_pres == 0 ? 3 :
   (pol_ok == 0 || max_drop == 0 || min_indep < 1 || min_qual < 1 || min_strong < 1 ? 4 :
    (((cur - prop) * 10000) > cur * max_drop ? 5 :
     (indep < min_indep || qual < min_qual || strong < min_strong ? 7 :
      (pin_ok == 0 ? 6 : 0)))))));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (eq_m_3(2) == 1 ? (let v = argc < 8 ? (0 - 1) : dg_auth_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_2(2) == 1 ? (let v = argc < 5 ? (0 - 1) : dg_drop_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = argc < 15 ? (0 - 1) : dg_obs_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = argc < 15 ? (0 - 1) : dg_move_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
