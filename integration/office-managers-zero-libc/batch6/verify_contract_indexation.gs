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
fn eq_status(ai:int) -> int =
  ((eq_u56(ai, 0, 126948300911731, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_factor(ai:int) -> int =
  ((eq_u56(ai, 0, 125823019606374, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_amount(ai:int) -> int =
  ((eq_u56(ai, 0, 128017765461345, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_change(ai:int) -> int =
  ((eq_u56(ai, 0, 111494907914339, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 23730000383400262, 7) in
  let w2 = put_u56(1, 22035721967845714, 7) in
  let w3 = put_u56(1, 22317149382526276, 7) in
  let w4 = put_u56(1, 9098816297902158, 7) in
  let w5 = put_u56(1, 14985739598258531, 7) in
  let w6 = put_u56(1, 32195304214246703, 7) in
  let w7 = put_u56(1, 13844166479803236, 7) in
  let w8 = put_u56(1, 30506450198732850, 7) in
  let w9 = put_u56(1, 29661963809665341, 7) in
  let w10 = put_u56(1, 11202304697708, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31084719004852837, 7) in
  let w2 = put_u56(1, 29604850461405812, 7) in
  let w3 = put_u56(1, 29682834535179374, 7) in
  let w4 = put_u56(1, 32777687904972399, 7) in
  let w5 = put_u56(1, 9634068848538721, 7) in
  let w6 = put_u56(1, 9618675146637648, 7) in
  let w7 = put_u56(1, 31630146619531619, 7) in
  let w8 = put_u56(1, 16363363243357025, 7) in
  let w9 = put_u56(1, 32195304214375477, 7) in
  let w10 = put_u56(1, 32496484656051044, 7) in
  let w11 = put_u56(1, 12440085985387621, 7) in
  let w12 = put_u56(1, 26859288608601122, 7) in
  let w13 = put_u56(1, 9680536099578224, 7) in
  let w14 = put_u56(1, 27415369697669434, 7) in
  let w15 = put_u56(1, 13574718269779049, 7) in
  let w16 = put_u56(1, 28556968938644012, 7) in
  let w17 = put_u56(1, 15258139241247583, 7) in
  let w18 = put_u56(1, 27644347489073698, 7) in
  let w19 = put_u56(1, 27356280429699641, 7) in
  let w20 = put_u56(1, 28210386230076726, 7) in
  let w21 = put_u56(1, 27922533293504306, 7) in
  let w22 = put_u56(1, 14745792676061488, 7) in
  let w23 = put_u56(1, 14130065255183158, 7) in
  let w24 = put_u56(1, 14185041729302886, 7) in
  let w25 = put_u56(1, 15030543954764856, 7) in
  let w26 = put_u56(1, 14132444737451620, 7) in
  let w27 = put_u56(1, 2952336464228705, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27;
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
fn flag_bad(v:int) -> int = (v < 0 || v > 1) ? 1 : 0;
fn ci_round_div(num:int, den:int) -> int =
  den <= 0 ? 0 : (num >= 0 ? ((num + den / 2) / den) : (0 - (((0 - num) + den / 2) / den)));
fn ci_term(c:int, fix:int, r:int) -> int =
  (c <= 0 || c > 1000000000) ? 0 :
  (let e = fix == 1 ? 10000 : r in
   (e <= 0 || e > 1000000) ? 0 : (c * e));
fn ci_raw_factor_at(off:int) -> int =
  let c0 = parse_i64_val(off + 11) in let f0 = parse_i64_val(off + 12) in let r0 = parse_i64_val(off + 13) in
  let c1 = parse_i64_val(off + 14) in let f1 = parse_i64_val(off + 15) in let r1 = parse_i64_val(off + 16) in
  let c2 = parse_i64_val(off + 17) in let f2 = parse_i64_val(off + 18) in let r2 = parse_i64_val(off + 19) in
  (c0 < 0 || c0 > 1000000000 || c1 < 0 || c1 > 1000000000 || c2 < 0 || c2 > 1000000000) ? 0 :
  (let tot = c0 + c1 + c2 in
   tot <= 0 ? 0 : ci_round_div(ci_term(c0,f0,r0) + ci_term(c1,f1,r1) + ci_term(c2,f2,r2), tot));
fn ci_applied_chg(rf:int, hfl:int, fl:int, hcap:int, cap:int) -> int =
  let c0 = rf - 10000 in
  let c1 = (hfl == 1 && c0 < fl) ? fl : c0 in
  (hcap == 1 && c1 > cap) ? cap : c1;
fn ci_status_at(off:int) -> int =
  let v0 = parse_i64_val(off) in let v1 = parse_i64_val(off + 1) in let v2 = parse_i64_val(off + 2) in let v3 = parse_i64_val(off + 3) in
  let v4 = parse_i64_val(off + 4) in let v5 = parse_i64_val(off + 5) in let v6 = parse_i64_val(off + 6) in let v7 = parse_i64_val(off + 7) in
  let v8 = parse_i64_val(off + 8) in let v9 = parse_i64_val(off + 9) in let v10 = parse_i64_val(off + 10) in let v11 = parse_i64_val(off + 11) in
  let v12 = parse_i64_val(off + 12) in let v13 = parse_i64_val(off + 13) in let v14 = parse_i64_val(off + 14) in let v15 = parse_i64_val(off + 15) in
  let v16 = parse_i64_val(off + 16) in let v17 = parse_i64_val(off + 17) in let v18 = parse_i64_val(off + 18) in let v19 = parse_i64_val(off + 19) in
  (flag_bad(v1) == 1 || flag_bad(v2) == 1 || flag_bad(v3) == 1 || flag_bad(v6) == 1 ||
   flag_bad(v7) == 1 || flag_bad(v9) == 1 || flag_bad(v12) == 1 || flag_bad(v15) == 1 || flag_bad(v18) == 1 ||
   v0 <= 0 || v0 > 1000000000 || v5 < 0 ||
   v11 < 0 || v11 > 1000000000 || v14 < 0 || v14 > 1000000000 || v17 < 0 || v17 > 1000000000) ? 11 :
  (v1 == 0 ? 1 :
   (v2 == 0 ? 2 :
    (v3 == 0 ? 3 :
     (v4 <= 0 ? 4 :
      (v5 > 3660 ? 5 :
       (v6 == 0 ? 6 :
        ((v7 == 1 && v9 == 1 && v8 > v10) ? 7 :
         ((v11 + v14 + v17) <= 0 ? 8 :
          (((v11 > 0 && v12 == 0 && v13 <= 0) || (v14 > 0 && v15 == 0 && v16 <= 0) || (v17 > 0 && v18 == 0 && v19 <= 0)) ? 9 :
           ((10000 + ci_applied_chg(ci_raw_factor_at(off), v7, v8, v9, v10)) <= 0 ? 10 : 0))))))))));
fn ci_amount_at(off:int) -> int =
  ci_status_at(off) != 0 ? (0 - 1) :
  (let v0 = parse_i64_val(off) in let f = 10000 + ci_applied_chg(ci_raw_factor_at(off), parse_i64_val(off + 7), parse_i64_val(off + 8), parse_i64_val(off + 9), parse_i64_val(off + 10)) in
   (v0 <= 0 || v0 > 1000000000 || f <= 0 || f > 1000000) ? (0 - 1) : ci_round_div(v0 * f, 10000));
effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (n >= 1 && parse_i64_ok(3) == 0) || (n >= 2 && parse_i64_ok(4) == 0) || (n >= 3 && parse_i64_ok(5) == 0) ||
  (n >= 4 && parse_i64_ok(6) == 0) || (n >= 5 && parse_i64_ok(7) == 0) || (n >= 6 && parse_i64_ok(8) == 0) ||
  (n >= 7 && parse_i64_ok(9) == 0) || (n >= 8 && parse_i64_ok(10) == 0) || (n >= 9 && parse_i64_ok(11) == 0) ||
  (n >= 10 && parse_i64_ok(12) == 0) || (n >= 11 && parse_i64_ok(13) == 0) || (n >= 12 && parse_i64_ok(14) == 0) ||
  (n >= 13 && parse_i64_ok(15) == 0) || (n >= 14 && parse_i64_ok(16) == 0) || (n >= 15 && parse_i64_ok(17) == 0) ||
  (n >= 16 && parse_i64_ok(18) == 0) || (n >= 17 && parse_i64_ok(19) == 0) || (n >= 18 && parse_i64_ok(20) == 0) ||
  (n >= 19 && parse_i64_ok(21) == 0) || (n >= 20 && parse_i64_ok(22) == 0)
  ? finish(put_err_parse(0), 2) :
  (n < 20 ? ((eq_status(2) == 1 || eq_amount(2) == 1) ? finish(put_i64_line(1, 0 - 1), 0) : finish(put_err_mode(0), 2)) :
   (eq_status(2) == 1 ? finish(put_i64_line(1, ci_status_at(3)), 0) :
    (eq_factor(2) == 1 ? finish(put_i64_line(1, ci_raw_factor_at(3)), 0) :
     (eq_amount(2) == 1 ? finish(put_i64_line(1, ci_amount_at(3)), 0) :
      (eq_change(2) == 1 ? finish(put_i64_line(1, ci_status_at(3) != 0 ? (0 - 1) : ci_applied_chg(ci_raw_factor_at(3), parse_i64_val(10), parse_i64_val(11), parse_i64_val(12), parse_i64_val(13))), 0) :
       finish(put_err_mode(0), 2))))));
effect(write, exit_group)
fn finish(w:int, rc:int) -> int = sys_exit(w < (0 - 1000000) ? 99 : rc);
effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && is_eval(1) == 1 ? do_eval(ac) :
  (ac == 2 && is_neg(1) == 1 ? finish(put_neg(0), 0) :
   (ac == 2 && is_json(1) == 1 ? finish(put_json(0), 0) :
    finish(put_pass(0), 0)));
