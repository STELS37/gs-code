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
fn eq_mask(ai:int) -> int =
  ((eq_u56(ai, 0, 1802723693, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_mode(ai:int) -> int =
  ((eq_u56(ai, 0, 1701080941, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_svc(ai:int) -> int =
  ((eq_u56(ai, 0, 28538277257700723, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 22026870042089798, 7) in
  let w2 = put_u56(1, 21778388969541715, 7) in
  let w3 = put_u56(1, 24012588224693327, 7) in
  let w4 = put_u56(1, 23434235462436180, 7) in
  let w5 = put_u56(1, 32767037280362579, 7) in
  let w6 = put_u56(1, 15254827096489337, 7) in
  let w7 = put_u56(1, 32480064745858848, 7) in
  let w8 = put_u56(1, 9062386081345853, 7) in
  let w9 = put_u56(1, 14422759513026420, 7) in
  let w10 = put_u56(1, 28548172509225016, 7) in
  let w11 = put_u56(1, 170933604, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 27428915856941669, 7) in
  let w2 = put_u56(1, 12794408796713838, 7) in
  let w3 = put_u56(1, 31369261715058541, 7) in
  let w4 = put_u56(1, 9618675667924085, 7) in
  let w5 = put_u56(1, 9697097509074035, 7) in
  let w6 = put_u56(1, 9661766251323962, 7) in
  let w7 = put_u56(1, 32767037280363052, 7) in
  let w8 = put_u56(1, 28555912040963961, 7) in
  let w9 = put_u56(1, 9618760490689124, 7) in
  let w10 = put_u56(1, 26866998040425831, 7) in
  let w11 = put_u56(1, 9680536099578224, 7) in
  let w12 = put_u56(1, 31371412534079802, 7) in
  let w13 = put_u56(1, 32476757586895220, 7) in
  let w14 = put_u56(1, 15818923473921395, 7) in
  let w15 = put_u56(1, 28548172509225516, 7) in
  let w16 = put_u56(1, 32407195504747108, 7) in
  let w17 = put_u56(1, 29400251139123573, 7) in
  let w18 = put_u56(1, 9634067820917345, 7) in
  let w19 = put_u56(1, 16097088135049273, 7) in
  let w20 = put_u56(1, 27644128413693538, 7) in
  let w21 = put_u56(1, 27364873971382072, 7) in
  let w22 = put_u56(1, 13571509073438053, 7) in
  let w23 = put_u56(1, 13901345499197751, 7) in
  let w24 = put_u56(1, 14131134705578084, 7) in
  let w25 = put_u56(1, 15590392824148530, 7) in
  let w26 = put_u56(1, 15825503612647217, 7) in
  let w27 = put_u56(1, 14972256889679927, 7) in
  let w28 = put_u56(1, 175972915, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43791760740, 5) in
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
fn mode_phys(m:int) -> int = (m == 1 || m == 2 || m == 4 || m == 8 || m == 16) ? 1 : 0;
fn cc_valid(l:int) -> int = (l == 0 || l == 2 || l == 3) ? 1 : 0;
fn res_mask(mask:int) -> int = mask <= 0 ? 0 : (mode_phys(mask) == 1 ? mask : 32);
fn val_leg(seq:int, mode:int, occ:int, dcc:int) -> int =
  (seq <= 0 || seq > 1000000) ? (0 - 3) :
  (mode_phys(mode) == 0 ? (0 - 2) :
   ((cc_valid(occ) == 0 || cc_valid(dcc) == 0) ? (0 - 5) : 0));

fn legs_mask(n:int, cnt:int, s0:int, m0:int, o0:int, d0:int, s1:int, m1:int, o1:int, d1:int, s2:int, m2:int, o2:int, d2:int, s3:int, m3:int, o3:int, d3:int) -> int =
  (n < 1 || cnt <= 0 || cnt > 4 || n < 1 + cnt * 4) ? (0 - 1) :
  (let e0 = val_leg(s0, m0, o0, d0) in e0 != 0 ? e0 :
   (cnt == 1 ? m0 :
    (let e1 = val_leg(s1, m1, o1, d1) in e1 != 0 ? e1 :
     (s1 == s0 ? (0 - 4) :
      (cnt == 2 ? (m0 | m1) :
       (let e2 = val_leg(s2, m2, o2, d2) in e2 != 0 ? e2 :
        ((s2 == s0 || s2 == s1) ? (0 - 4) :
         (cnt == 3 ? (m0 | m1 | m2) :
          (let e3 = val_leg(s3, m3, o3, d3) in e3 != 0 ? e3 :
           ((s3 == s0 || s3 == s1 || s3 == s2) ? (0 - 4) : (m0 | m1 | m2 | m3)))))))))));

fn svc_mode(f0:int, f1:int, f2:int, f3:int, f4:int, f5:int, f6:int) -> int =
  ((f0 != 0 && f0 != 1) || (f1 != 0 && f1 != 1) || (f2 != 0 && f2 != 1) || (f3 != 0 && f3 != 1) ||
   (f4 != 0 && f4 != 1) || (f5 != 0 && f5 != 1) || (f6 != 0 && f6 != 1)) ? (0 - 1) :
  (f0 == 1 ? 32 : res_mask(f1 + f2 * 2 + f3 * 4 + f4 * 8 + f5 * 16));
effect(write, exit_group)
fn do_eval_res(n:int) -> int =
  eq_svc(2) == 1 ? finish(put_i64_line(1, n < 7 ? (0 - 1) : svc_mode(
    parse_i64_val(3), parse_i64_val(4), parse_i64_val(5), parse_i64_val(6),
    parse_i64_val(7), parse_i64_val(8), parse_i64_val(9))), 0) :
  (let lm = legs_mask(n,
     n >= 1 ? parse_i64_val(3) : 0,
     n >= 2 ? parse_i64_val(4) : 0, n >= 3 ? parse_i64_val(5) : 0, n >= 4 ? parse_i64_val(6) : 0, n >= 5 ? parse_i64_val(7) : 0,
     n >= 6 ? parse_i64_val(8) : 0, n >= 7 ? parse_i64_val(9) : 0, n >= 8 ? parse_i64_val(10) : 0, n >= 9 ? parse_i64_val(11) : 0,
     n >= 10 ? parse_i64_val(12) : 0, n >= 11 ? parse_i64_val(13) : 0, n >= 12 ? parse_i64_val(14) : 0, n >= 13 ? parse_i64_val(15) : 0,
     n >= 14 ? parse_i64_val(16) : 0, n >= 15 ? parse_i64_val(17) : 0, n >= 16 ? parse_i64_val(18) : 0, n >= 17 ? parse_i64_val(19) : 0) in
   eq_mask(2) == 1 ? finish(put_i64_line(1, lm), 0) :
   (eq_mode(2) == 1 ? finish(put_i64_line(1, lm < 0 ? lm : res_mask(lm)), 0) :
    finish(put_err_mode(0), 2)));

effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (n >= 1 && parse_i64_ok(3) == 0) || (n >= 2 && parse_i64_ok(4) == 0) || (n >= 3 && parse_i64_ok(5) == 0) ||
  (n >= 4 && parse_i64_ok(6) == 0) || (n >= 5 && parse_i64_ok(7) == 0) || (n >= 6 && parse_i64_ok(8) == 0) ||
  (n >= 7 && parse_i64_ok(9) == 0) || (n >= 8 && parse_i64_ok(10) == 0) || (n >= 9 && parse_i64_ok(11) == 0) ||
  (n >= 10 && parse_i64_ok(12) == 0) || (n >= 11 && parse_i64_ok(13) == 0) || (n >= 12 && parse_i64_ok(14) == 0) ||
  (n >= 13 && parse_i64_ok(15) == 0) || (n >= 14 && parse_i64_ok(16) == 0) || (n >= 15 && parse_i64_ok(17) == 0) ||
  (n >= 16 && parse_i64_ok(18) == 0) || (n >= 17 && parse_i64_ok(19) == 0)
  ? finish(put_err_parse(0), 2) : do_eval_res(n);
effect(write, exit_group)
fn finish(w:int, rc:int) -> int = sys_exit(w < (0 - 1000000) ? 99 : rc);
effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && is_eval(1) == 1 ? do_eval(ac) :
  (ac == 2 && is_neg(1) == 1 ? finish(put_neg(0), 0) :
   (ac == 2 && is_json(1) == 1 ? finish(put_json(0), 0) :
    finish(put_pass(0), 0)));
