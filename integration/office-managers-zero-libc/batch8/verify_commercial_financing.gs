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
  ((eq_u56(ai, 0, 62008044058725, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 63107555686501, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 1882287724, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_3(ai:int) -> int =
  ((eq_u56(ai, 0, 465491488628, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_m_4(ai:int) -> int =
  ((eq_u56(ai, 0, 1953722211, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_5(ai:int) -> int =
  ((eq_u56(ai, 0, 125823019606374, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_m_6(ai:int) -> int =
  ((eq_u56(ai, 0, 126948300911731, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 21758576034797894, 7) in
  let w2 = put_u56(1, 26823966073246277, 7) in
  let w3 = put_u56(1, 20621676682037574, 7) in
  let w4 = put_u56(1, 23453963049256782, 7) in
  let w5 = put_u56(1, 34186468421365792, 7) in
  let w6 = put_u56(1, 9064585104732477, 7) in
  let w7 = put_u56(1, 17296848832263527, 7) in
  let w8 = put_u56(1, 32686501539033905, 7) in
  let w9 = put_u56(1, 15536363111806063, 7) in
  let w10 = put_u56(1, 28259013969929760, 7) in
  let w11 = put_u56(1, 667709, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 30803244028142181, 7) in
  let w2 = put_u56(1, 30506402752652653, 7) in
  let w3 = put_u56(1, 27987387437639213, 7) in
  let w4 = put_u56(1, 32407195272834665, 7) in
  let w5 = put_u56(1, 16363427936362868, 7) in
  let w6 = put_u56(1, 12422640249688098, 7) in
  let w7 = put_u56(1, 34186468421365794, 7) in
  let w8 = put_u56(1, 28259044202475615, 7) in
  let w9 = put_u56(1, 29029495850744354, 7) in
  let w10 = put_u56(1, 31630146602688885, 7) in
  let w11 = put_u56(1, 16363363243357025, 7) in
  let w12 = put_u56(1, 32773641878647601, 7) in
  let w13 = put_u56(1, 32496484656049249, 7) in
  let w14 = put_u56(1, 12445587838493797, 7) in
  let w15 = put_u56(1, 28259013969929762, 7) in
  let w16 = put_u56(1, 33059162882587170, 7) in
  let w17 = put_u56(1, 27417917471945833, 7) in
  let w18 = put_u56(1, 27903655771780402, 7) in
  let w19 = put_u56(1, 28769152180499513, 7) in
  let w20 = put_u56(1, 27978397080697188, 7) in
  let w21 = put_u56(1, 27697129047930421, 7) in
  let w22 = put_u56(1, 14181738124698928, 7) in
  let w23 = put_u56(1, 14132449818195513, 7) in
  let w24 = put_u56(1, 28489653609980516, 7) in
  let w25 = put_u56(1, 28200700323771190, 7) in
  let w26 = put_u56(1, 28772261636355888, 7) in
  let w27 = put_u56(1, 28490760909448802, 7) in
  let w28 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43808537956, 5) in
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
fn cf_rdiv(num:int, den:int) -> int = den <= 0 || num < 0 ? 0 : ((num + (den / 2)) / den);
fn cf_ms(a:int, b:int) -> int = a <= 0 || b <= 0 || a > 3000000000 || b > 3000000000 ? 0 : cf_rdiv(a * b, 100000000);
fn cf_m9(a:int, b:int) -> int = a <= 0 || b <= 0 || a > 3000000000 || b > 3000000000 ? 0 : cf_rdiv(a * b, 1000000000);

fn cf_ln1p_e9(rate_bp:int) -> int =
  rate_bp <= 0 || rate_bp >= 20000 ? 0 :
  (let t = cf_rdiv(rate_bp * 1000000000, 20000 + rate_bp) in
   let t2 = cf_m9(t, t) in
   let p3 = cf_m9(t, t2) in let p5 = cf_m9(p3, t2) in let p7 = cf_m9(p5, t2) in
   let p9 = cf_m9(p7, t2) in let p11 = cf_m9(p9, t2) in let p13 = cf_m9(p11, t2) in
   let p15 = cf_m9(p13, t2) in let p17 = cf_m9(p15, t2) in
   let p19 = cf_m9(p17, t2) in let p21 = cf_m9(p19, t2) in
   2 * (t + cf_rdiv(p3, 3) + cf_rdiv(p5, 5) + cf_rdiv(p7, 7) + cf_rdiv(p9, 9) +
        cf_rdiv(p11, 11) + cf_rdiv(p13, 13) + cf_rdiv(p15, 15) + cf_rdiv(p17, 17) +
        cf_rdiv(p19, 19) + cf_rdiv(p21, 21)));

fn cf_exp_e8(x_e8:int) -> int =
  x_e8 <= 0 || x_e8 > 400000000 ? 100000000 :
  (let h = cf_rdiv(x_e8, 16) in
   let h2 = cf_ms(h, h) in let h3 = cf_ms(h2, h) in let h4 = cf_ms(h3, h) in
   let h5 = cf_ms(h4, h) in let h6 = cf_ms(h5, h) in
   let y0 = 100000000 + h + cf_rdiv(h2, 2) + cf_rdiv(h3, 6) +
            cf_rdiv(h4, 24) + cf_rdiv(h5, 120) + cf_rdiv(h6, 720) in
   let y1 = cf_ms(y0, y0) in let y2 = cf_ms(y1, y1) in let y3 = cf_ms(y2, y2) in
   cf_ms(y3, y3));

fn cf_exp_e9_small(x_e9:int) -> int =
  x_e9 <= 0 || x_e9 > 1200000000 ? 1000000000 :
  (let h = cf_rdiv(x_e9, 32) in
   let h2 = cf_m9(h, h) in let h3 = cf_m9(h2, h) in let h4 = cf_m9(h3, h) in
   let h5 = cf_m9(h4, h) in let h6 = cf_m9(h5, h) in
   let y0 = 1000000000 + h + cf_rdiv(h2, 2) + cf_rdiv(h3, 6) +
            cf_rdiv(h4, 24) + cf_rdiv(h5, 120) + cf_rdiv(h6, 720) in
   let y1 = cf_m9(y0, y0) in let y2 = cf_m9(y1, y1) in let y3 = cf_m9(y2, y2) in
   let y4 = cf_m9(y3, y3) in cf_m9(y4, y4));

fn cf_factor_ppm(rate_bp:int, days:int) -> int =
  days <= 0 || days > 1095 || rate_bp <= 0 || rate_bp >= 20000 ? 0 :
  (let ln_u = cf_ln1p_e9(rate_bp) in
   let x_e9 = (ln_u < 0 || ln_u > 1200000000) ? 0 : cf_rdiv(ln_u * days, 365) in
   x_e9 <= 1200000000 ? (let d9 = cf_exp_e9_small(x_e9) - 1000000000 in d9 <= 0 ? 0 : cf_rdiv(d9, 1000)) :
   (let d8 = cf_exp_e8(cf_rdiv(x_e9, 10)) - 100000000 in d8 <= 0 ? 0 : cf_rdiv(d8, 100)));

fn cf_cost_core(cost:int, rate_bp:int, days:int) -> int =
  cost <= 0 || cost > 1000000000 || days <= 0 || days > 1095 || rate_bp <= 0 || rate_bp >= 20000 ? 0 :
  (let ln_u = cf_ln1p_e9(rate_bp) in
   let x_e9 = (ln_u < 0 || ln_u > 1200000000) ? 0 : cf_rdiv(ln_u * days, 365) in
   x_e9 <= 1200000000 ? (let d9 = cf_exp_e9_small(x_e9) - 1000000000 in d9 <= 0 || d9 > 5000000000 ? 0 : cf_rdiv(cost * d9, 1000000000)) :
   (let d8 = cf_exp_e8(cf_rdiv(x_e9, 10)) - 100000000 in d8 <= 0 || d8 > 5000000000 ? 0 : cf_rdiv(cost * d8, 100000000)));

fn fb(v:int) -> int = v < 0 || v > 1 ? 1 : 0;

fn cf_status_at(off:int) -> int =
  let cost = parse_i64_val(off + 0) in let days = parse_i64_val(off + 1) in
  let v2 = parse_i64_val(off + 2) in let v3 = parse_i64_val(off + 3) in
  let rate = parse_i64_val(off + 4) in let v5 = parse_i64_val(off + 5) in
  let v6 = parse_i64_val(off + 6) in let v7 = parse_i64_val(off + 7) in
  let v8 = parse_i64_val(off + 8) in let v9 = parse_i64_val(off + 9) in
  let v10 = parse_i64_val(off + 10) in let v11 = parse_i64_val(off + 11) in
  let v12 = parse_i64_val(off + 12) in let v13 = parse_i64_val(off + 13) in
  let v14 = parse_i64_val(off + 14) in let v15 = parse_i64_val(off + 15) in
  cost < 0 || cost > 1000000000 || days < 0 || days > 1095 ||
  fb(v2) == 1 || fb(v3) == 1 || fb(v5) == 1 || fb(v6) == 1 || fb(v7) == 1 ||
  fb(v8) == 1 || fb(v9) == 1 || fb(v10) == 1 || fb(v11) == 1 || fb(v12) == 1 ||
  fb(v13) == 1 || fb(v14) == 1 || fb(v15) == 1 ? 10 :
  (days == 0 ? 0 : (v2 == 0 ? 2 : (v3 == 0 ? 3 : (rate < 0 || rate >= 20000 ? 4 :
   (v5 == 0 ? 5 : (v6 == 0 ? 6 : (v7 == 0 ? 7 : (v9 == 0 ? 8 : (v14 == 0 ? 9 :
    (v10 == 1 || v11 == 0 || v12 == 1 || v13 == 1 || v8 == 0 ? 1 : 0))))))))));

fn cf_factor_at(off:int) -> int =
  let st = cf_status_at(off) in st > 1 ? (0 - 1) : cf_factor_ppm(parse_i64_val(off + 4), parse_i64_val(off + 1));

fn cf_cost_at(off:int) -> int =
  let st = cf_status_at(off) in st > 1 ? (0 - 1) : cf_cost_core(parse_i64_val(off + 0), parse_i64_val(off + 4), parse_i64_val(off + 1));

fn cf_total_at(off:int) -> int =
  let st = cf_status_at(off) in st > 1 ? (0 - 1) : (parse_i64_val(off + 0) + cf_cost_core(parse_i64_val(off + 0), parse_i64_val(off + 4), parse_i64_val(off + 1)));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (eq_m_6(2) == 1 ? (let v = argc < 19 ? (0 - 1) : cf_status_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_5(2) == 1 ? (let v = argc < 19 ? (0 - 1) : cf_factor_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_4(2) == 1 ? (let v = argc < 19 ? (0 - 1) : cf_cost_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_3(2) == 1 ? (let v = argc < 19 ? (0 - 1) : cf_total_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_2(2) == 1 ? (let v = argc < 4 ? (0 - 99) : cf_ln1p_e9(parse_i64_val(3)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = argc < 4 ? (0 - 99) : cf_exp_e9_small(parse_i64_val(3)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = argc < 4 ? (0 - 99) : cf_exp_e8(parse_i64_val(3)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
