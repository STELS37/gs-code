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
  ((eq_u56(ai, 0, 32760384694743664, 7) == 1) && (eq_u56(ai, 7, 25701, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 28557011887744097, 7) == 1) && (eq_u56(ai, 7, 100, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 30809868128842352, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
fn eq_m_3(ai:int) -> int =
  ((eq_u56(ai, 0, 1953265005, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_4(ai:int) -> int =
  ((eq_u56(ai, 0, 126948300911731, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 21758576034797894, 7) in
  let w2 = put_u56(1, 26823966073246277, 7) in
  let w3 = put_u56(1, 23185742193901891, 7) in
  let w4 = put_u56(1, 23434235461981001, 7) in
  let w5 = put_u56(1, 32767037280362579, 7) in
  let w6 = put_u56(1, 13568176158948729, 7) in
  let w7 = put_u56(1, 32480064745858848, 7) in
  let w8 = put_u56(1, 31371404162054461, 7) in
  let w9 = put_u56(1, 9070095786336628, 7) in
  let w10 = put_u56(1, 17280360352670054, 7) in
  let w11 = put_u56(1, 2608, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 30803244028142181, 7) in
  let w2 = put_u56(1, 30506402752652653, 7) in
  let w3 = put_u56(1, 12788864043279149, 7) in
  let w4 = put_u56(1, 9618675551398258, 7) in
  let w5 = put_u56(1, 9697097509074035, 7) in
  let w6 = put_u56(1, 9661766251323962, 7) in
  let w7 = put_u56(1, 32767037280363052, 7) in
  let w8 = put_u56(1, 28555912040963961, 7) in
  let w9 = put_u56(1, 9618734754439780, 7) in
  let w10 = put_u56(1, 26866998040425831, 7) in
  let w11 = put_u56(1, 9680536099578224, 7) in
  let w12 = put_u56(1, 32773641878649146, 7) in
  let w13 = put_u56(1, 32496484656049249, 7) in
  let w14 = put_u56(1, 12447795451683941, 7) in
  let w15 = put_u56(1, 28259013969929762, 7) in
  let w16 = put_u56(1, 33059162882587170, 7) in
  let w17 = put_u56(1, 27417917471945833, 7) in
  let w18 = put_u56(1, 14111381912958258, 7) in
  let w19 = put_u56(1, 28491886188126518, 7) in
  let w20 = put_u56(1, 16104793275970403, 7) in
  let w21 = put_u56(1, 13848578249668450, 7) in
  let w22 = put_u56(1, 27361773021716791, 7) in
  let w23 = put_u56(1, 28541360003037240, 7) in
  let w24 = put_u56(1, 13570603637551409, 7) in
  let w25 = put_u56(1, 13850785828921702, 7) in
  let w26 = put_u56(1, 14413928334372962, 7) in
  let w27 = put_u56(1, 28767855049925168, 7) in
  let w28 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 171523428, 4) in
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
fn cr_mult_x100(c:int) -> int =
  c == 1 ? 145 : (c == 2 ? 190 : (c == 3 ? 235 : (c == 4 ? 190 :
  (c == 5 ? 140 : (c == 6 ? 190 : (c == 7 ? 255 : (c == 8 ? 190 :
  (c == 9 ? 150 : (c == 10 ? 195 : (c == 11 ? 260 : (c == 12 ? 195 :
  (c == 13 ? 135 : (c == 14 ? 140 : (c == 15 ? 125 : (c == 16 ? 130 :
  (c == 17 ? 130 : (c == 18 ? 125 : 0)))))))))))))))));

fn cr_family(c:int) -> int =
  c >= 1 && c <= 4 ? 1 : (c >= 5 && c <= 8 ? 2 : (c >= 9 && c <= 12 ? 3 : (c >= 13 && c <= 18 ? (c - 9) : 0)));

fn cr_rhup(num:int, den:int) -> int = den <= 0 ? 0 : ((num + (den / 2)) / den);

fn cr_step_status(k:int, n:int, c:int, incl:int, seen:int) -> int =
  k >= n ? 0 : (c < 1 || c > 18 ? 3 : (let f = cr_family(c) in let bit = 1 << f in
    ((seen & bit) != 0 ? 5 : (incl < 0 || incl > 1 ? 4 : 0))));

fn cr_status_at(off:int) -> int =
  let mode = parse_i64_val(off + 0) in let base = parse_i64_val(off + 1) in
  let sep = parse_i64_val(off + 2) in let n = parse_i64_val(off + 3) in
  mode != 1 ? 1 : (n < 1 || n > 4 ? 2 :
   (let c0 = parse_i64_val(off + 4) in let i0 = parse_i64_val(off + 5) in
    let s0 = cr_step_status(0, n, c0, i0, 0) in s0 != 0 ? s0 :
    (let m0 = 1 << cr_family(c0) in
     let c1 = parse_i64_val(off + 6) in let i1 = parse_i64_val(off + 7) in
     let s1 = cr_step_status(1, n, c1, i1, m0) in s1 != 0 ? s1 :
     (let m1 = n > 1 ? (m0 | (1 << cr_family(c1))) : m0 in
      let c2 = parse_i64_val(off + 8) in let i2 = parse_i64_val(off + 9) in
      let s2 = cr_step_status(2, n, c2, i2, m1) in s2 != 0 ? s2 :
      (let m2 = n > 2 ? (m1 | (1 << cr_family(c2))) : m1 in
       let c3 = parse_i64_val(off + 10) in let i3 = parse_i64_val(off + 11) in
       let s3 = cr_step_status(3, n, c3, i3, m2) in s3 != 0 ? s3 :
       (base <= 0 || sep < 0 ? 6 : (sep > base ? 7 : 0)))))));

fn cr_top_step(k:int, n:int, c:int, incl:int, top:int) -> int =
  k >= n || incl != 0 ? top : (let m = cr_mult_x100(c) in m > top ? m : top);

fn cr_sum_step(k:int, n:int, c:int, incl:int, se:int) -> int =
  k >= n || incl != 0 ? se : (let m = cr_mult_x100(c) in se + (m - 100));

fn cr_factor_at(off:int) -> int =
  cr_status_at(off) != 0 ? (0 - 1) :
  (let n = parse_i64_val(off + 3) in
   let c0 = parse_i64_val(off + 4) in let i0 = parse_i64_val(off + 5) in
   let c1 = parse_i64_val(off + 6) in let i1 = parse_i64_val(off + 7) in
   let c2 = parse_i64_val(off + 8) in let i2 = parse_i64_val(off + 9) in
   let c3 = parse_i64_val(off + 10) in let i3 = parse_i64_val(off + 11) in
   let t0 = cr_top_step(0, n, c0, i0, 0) in let t1 = cr_top_step(1, n, c1, i1, t0) in
   let t2 = cr_top_step(2, n, c2, i2, t1) in let top = cr_top_step(3, n, c3, i3, t2) in
   let s0 = cr_sum_step(0, n, c0, i0, 0) in let s1 = cr_sum_step(1, n, c1, i1, s0) in
   let s2 = cr_sum_step(2, n, c2, i2, s1) in let se = cr_sum_step(3, n, c3, i3, s2) in
   top == 0 ? 10000 : (let raw = top * 100 + 30 * (se - (top - 100)) in raw > 32000 ? 32000 : raw));

fn cr_premium_at(off:int) -> int =
  let f = cr_factor_at(off) in f < 0 ? (0 - 1) :
  cr_rhup((parse_i64_val(off + 1) - parse_i64_val(off + 2)) * (f - 10000), 10000);

fn cr_adjusted_at(off:int) -> int =
  let p = cr_premium_at(off) in p < 0 ? (0 - 1) : (parse_i64_val(off + 1) + p);

fn cr_protected_at(off:int) -> int =
  let f = cr_factor_at(off) in f < 0 ? (0 - 1) :
  (parse_i64_val(off + 1) + cr_rhup((parse_i64_val(off + 1) - parse_i64_val(off + 2)) * (f - 10000) * 55, 1000000));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (argc < 15 ? (let w = put_i64_line(1, 0 - 1) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (eq_m_4(2) == 1 ? (let v = cr_status_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_3(2) == 1 ? (let v = cr_factor_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_2(2) == 1 ? (let v = cr_premium_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = cr_adjusted_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = cr_protected_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
