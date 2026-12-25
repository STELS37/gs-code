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
  ((eq_u56(ai, 0, 127978876068212, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 491495844966, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 1802725746, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_3(ai:int) -> int =
  ((eq_u56(ai, 0, 1667594341, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_4(ai:int) -> int =
  ((eq_u56(ai, 0, 30518463306100329, 7) == 1) && (eq_u56(ai, 7, 25701, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
fn eq_m_5(ai:int) -> int =
  ((eq_u56(ai, 0, 126948300911731, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 20633750037551430, 7) in
  let w2 = put_u56(1, 20916363230922574, 7) in
  let w3 = put_u56(1, 20638178450096965, 7) in
  let w4 = put_u56(1, 18383973051681091, 7) in
  let w5 = put_u56(1, 29680635373179731, 7) in
  let w6 = put_u56(1, 9068974712912244, 7) in
  let w7 = put_u56(1, 17296848832263527, 7) in
  let w8 = put_u56(1, 32686492949098801, 7) in
  let w9 = put_u56(1, 16098213553599599, 7) in
  let w10 = put_u56(1, 28259013969929760, 7) in
  let w11 = put_u56(1, 667709, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31078164884759141, 7) in
  let w2 = put_u56(1, 31369548538539625, 7) in
  let w3 = put_u56(1, 32211487873525098, 7) in
  let w4 = put_u56(1, 12422726604645225, 7) in
  let w5 = put_u56(1, 32498765033403170, 7) in
  let w6 = put_u56(1, 23453963049384482, 7) in
  let w7 = put_u56(1, 29680635373300770, 7) in
  let w8 = put_u56(1, 32496484656052596, 7) in
  let w9 = put_u56(1, 9618769213285477, 7) in
  let w10 = put_u56(1, 26866998040425831, 7) in
  let w11 = put_u56(1, 9680536099578224, 7) in
  let w12 = put_u56(1, 31371412534014266, 7) in
  let w13 = put_u56(1, 32476757586895220, 7) in
  let w14 = put_u56(1, 16098199427376499, 7) in
  let w15 = put_u56(1, 28548172509225516, 7) in
  let w16 = put_u56(1, 32407195504747108, 7) in
  let w17 = put_u56(1, 29400251139123573, 7) in
  let w18 = put_u56(1, 9634067820917345, 7) in
  let w19 = put_u56(1, 27924534718247219, 7) in
  let w20 = put_u56(1, 15821097798231394, 7) in
  let w21 = put_u56(1, 15312032574563172, 7) in
  let w22 = put_u56(1, 14180617037100641, 7) in
  let w23 = put_u56(1, 28485293483110450, 7) in
  let w24 = put_u56(1, 13847688372106852, 7) in
  let w25 = put_u56(1, 27920316335613285, 7) in
  let w26 = put_u56(1, 28822817662578788, 7) in
  let w27 = put_u56(1, 14749091210801717, 7) in
  let w28 = put_u56(1, 175972961, 4) in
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
   (argc <= 18 || parse_i64_ok(18) == 1) &&
   (argc <= 19 || parse_i64_ok(19) == 1) &&
   (argc <= 20 || parse_i64_ok(20) == 1) &&
   (argc <= 21 || parse_i64_ok(21) == 1) &&
   (argc <= 22 || parse_i64_ok(22) == 1)) ? 1 : 0;
fn rdiv(num:int, den:int) -> int =
  den <= 0 || num <= 0 || num > 4000000000000000000 || den > 1000000000000 ? 0 : ((num + (den / 2)) / den);

fn cdiv(num:int, den:int) -> int =
  den <= 0 || num <= 0 || num > 4000000000000000000 || den > 1000000000000 ? 0 : ((num + den - 1) / den);

fn mul_s(a:int, b:int) -> int =
  a <= 0 || b <= 0 || a > 3000000000 || b > 3000000000 ? 0 : ((a * b) / 100000000);

fn ln1p_e8(rate_bp:int) -> int =
  rate_bp <= 0 || rate_bp >= 20000 ? 0 :
  (let t = (rate_bp * 100000000) / (20000 + rate_bp) in
   let t2 = mul_s(t, t) in
   let p3 = mul_s(t, t2) in let p5 = mul_s(p3, t2) in let p7 = mul_s(p5, t2) in
   let p9 = mul_s(p7, t2) in let p11 = mul_s(p9, t2) in let p13 = mul_s(p11, t2) in
   let p15 = mul_s(p13, t2) in let p17 = mul_s(p15, t2) in
   2 * (t + p3/3 + p5/5 + p7/7 + p9/9 + p11/11 + p13/13 + p15/15 + p17/17));

fn exp_e8(x_e8:int) -> int =
  x_e8 <= 0 || x_e8 > 400000000 ? 100000000 :
  (let h = x_e8 / 16 in
   let h2 = mul_s(h, h) in let h3 = mul_s(h2, h) in let h4 = mul_s(h3, h) in
   let h5 = mul_s(h4, h) in let h6 = mul_s(h5, h) in
   let y0 = 100000000 + h + h2/2 + h3/6 + h4/24 + h5/120 + h6/720 in
   let y1 = mul_s(y0, y0) in let y2 = mul_s(y1, y1) in let y3 = mul_s(y2, y2) in
   mul_s(y3, y3));

fn fund_diff_e8(rate_bp:int, days:int) -> int =
  days <= 0 || days > 1095 || rate_bp <= 0 || rate_bp >= 20000 ? 0 :
  (let ln_u = ln1p_e8(rate_bp) in
   let x_e8 = (ln_u < 0 || ln_u > 120000000) ? 0 : ((ln_u * days) / 365) in
   let diff = exp_e8(x_e8) - 100000000 in
   diff <= 0 ? 0 : diff);

fn fund_mul(base:int, diff:int) -> int =
  base <= 0 || base > 50000000000 || diff <= 0 || diff > 5000000000 ? 0 :
  (let q = base / 100000 in let r = base - q * 100000 in
   let hi = q * diff in let lo = r * diff in
   let hi_q = hi / 1000 in let hi_r = hi - hi_q * 1000 in
   hi_q + rdiv(hi_r * 100000 + lo, 100000000));
fn mpp_val_at(off:int) -> int =
  let v0 = parse_i64_val(off + 0) in let v1 = parse_i64_val(off + 1) in
  let v2 = parse_i64_val(off + 2) in let v3 = parse_i64_val(off + 3) in
  let v4 = parse_i64_val(off + 4) in let v5 = parse_i64_val(off + 5) in
  let v6 = parse_i64_val(off + 6) in let v7 = parse_i64_val(off + 7) in
  let v8 = parse_i64_val(off + 8) in let v9 = parse_i64_val(off + 9) in
  let v10 = parse_i64_val(off + 10) in let v11 = parse_i64_val(off + 11) in
  let v12 = parse_i64_val(off + 12) in let v13 = parse_i64_val(off + 13) in
  let v14 = parse_i64_val(off + 14) in let v15 = parse_i64_val(off + 15) in
  let v16 = parse_i64_val(off + 16) in let v17 = parse_i64_val(off + 17) in
  let v18 = parse_i64_val(off + 18) in let v19 = parse_i64_val(off + 19) in
  v0 <= 0 || v1 <= 0 || v2 <= 0 || v3 <= 0 || v6 <= 0 || v7 <= 0 ||
  v8 <= 0 || v8 > 10000 || v9 <= 0 || v9 > 10000 || v4 < 0 || v5 < 0 ? 1 :
  (v10 < 0 || v11 < 0 || v12 < 0 || v13 < 0 || v14 < 0 ||
   v15 < 0 || v15 > 1095 || v16 < 0 || v16 >= 20000 || v17 < 0 || v17 > 10000 ? 2 :
   (v18 <= 0 || v19 <= 0 || v18 > v19 || v19 >= 9500 ? 3 :
    (v0 > 1000000 || v1 > 31 || v2 > 50000 || v3 < 10 || v3 > 1000 ||
     v4 > 5000 || v5 > 5000 || v6 > 2400 || v7 > 240 ||
     v10 > 100000 || v11 > 5000 || v12 > 100000 || v13 > 1000000 || v14 > 1000000 ? 4 : 0)));

fn mpp_trips(vol:int, payload:int, density:int) -> int = rdiv(vol * density * 1000, payload);
fn mpp_atd(trips:int, cycle_h:int, hours_day:int, util_bp:int) -> int = rdiv(trips * cycle_h * 1000, hours_day * util_bp);

fn mpp_installed_at(off:int) -> int =
  mpp_val_at(off) != 0 ? 0 :
  (let trips = mpp_trips(parse_i64_val(off + 0), parse_i64_val(off + 2), parse_i64_val(off + 3)) in
   let atd = mpp_atd(trips, parse_i64_val(off + 6), parse_i64_val(off + 7), parse_i64_val(off + 8)) in
   let raw = cdiv(atd * 10, parse_i64_val(off + 1) * parse_i64_val(off + 9)) in
   raw < 1 ? 1 : raw);

fn mpp_exec_at(off:int) -> int =
  mpp_val_at(off) != 0 ? 0 :
  (let trips = mpp_trips(parse_i64_val(off + 0), parse_i64_val(off + 2), parse_i64_val(off + 3)) in
   let atd = mpp_atd(trips, parse_i64_val(off + 6), parse_i64_val(off + 7), parse_i64_val(off + 8)) in
   let inst = mpp_installed_at(off) in
   let actual_km = rdiv(trips * (parse_i64_val(off + 4) + parse_i64_val(off + 5)), 10000) in
   let fuel_l = rdiv(actual_km * parse_i64_val(off + 11), 100) in
   let fuel_cost = rdiv(fuel_l * parse_i64_val(off + 10), 1000) in
   let var_cost = rdiv(actual_km * parse_i64_val(off + 12), 100) in
   let driver_cost = rdiv(atd * parse_i64_val(off + 14), 1000) in
   let fixed_cost = inst * parse_i64_val(off + 1) * parse_i64_val(off + 13) in
   let base = fuel_cost + var_cost + driver_cost + fixed_cost in
   base + fund_mul(base, fund_diff_e8(parse_i64_val(off + 16), parse_i64_val(off + 15))));

fn mpp_risk_at(off:int) -> int =
  let e = mpp_exec_at(off) in e <= 0 ? 0 : (e + rdiv(e * parse_i64_val(off + 17), 10000));

fn mpp_level(risk:int, mbp:int) -> int =
  risk <= 0 || mbp <= 0 || mbp >= 9500 ? 0 : rdiv(risk * 10000, 10000 - mbp);

fn mpp_floor_at(off:int) -> int = mpp_level(mpp_risk_at(off), parse_i64_val(off + 18));
fn mpp_target_at(off:int) -> int = mpp_level(mpp_risk_at(off), parse_i64_val(off + 19));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (argc < 23 ? (let w = put_i64_line(1, 0 - 1) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (eq_m_5(2) == 1 ? (let v = mpp_val_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_4(2) == 1 ? (let v = mpp_installed_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_3(2) == 1 ? (let v = mpp_exec_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_2(2) == 1 ? (let v = mpp_risk_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = mpp_floor_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = mpp_target_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
