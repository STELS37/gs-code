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
  let w1 = put_u56(1, 21758576034797894, 7) in
  let w2 = put_u56(1, 26823966073246277, 7) in
  let w3 = put_u56(1, 22553475946730823, 7) in
  let w4 = put_u56(1, 32195281551577921, 7) in
  let w5 = put_u56(1, 13283415754896489, 7) in
  let w6 = put_u56(1, 32195304214245682, 7) in
  let w7 = put_u56(1, 13844175069737828, 7) in
  let w8 = put_u56(1, 30506450198732852, 7) in
  let w9 = put_u56(1, 29661963809534781, 7) in
  let w10 = put_u56(1, 11202304697708, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43825315172, 5) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 30803244028142181, 7) in
  let w2 = put_u56(1, 30506402752652653, 7) in
  let w3 = put_u56(1, 9680591632295725, 7) in
  let w4 = put_u56(1, 33060534189498924, 7) in
  let w5 = put_u56(1, 23434235494408819, 7) in
  let w6 = put_u56(1, 32195281582563923, 7) in
  let w7 = put_u56(1, 32476757587752041, 7) in
  let w8 = put_u56(1, 13847499125319027, 7) in
  let w9 = put_u56(1, 28273260578153004, 7) in
  let w10 = put_u56(1, 28555912040963955, 7) in
  let w11 = put_u56(1, 9618751883977316, 7) in
  let w12 = put_u56(1, 31630116487720820, 7) in
  let w13 = put_u56(1, 16363363243357025, 7) in
  let w14 = put_u56(1, 29661963842499891, 7) in
  let w15 = put_u56(1, 12437925218510188, 7) in
  let w16 = put_u56(1, 26851673447428898, 7) in
  let w17 = put_u56(1, 9629751314573427, 7) in
  let w18 = put_u56(1, 14180647957832250, 7) in
  let w19 = put_u56(1, 28209299639918899, 7) in
  let w20 = put_u56(1, 27358277639682103, 7) in
  let w21 = put_u56(1, 14465403467293542, 7) in
  let w22 = put_u56(1, 14182816144308069, 7) in
  let w23 = put_u56(1, 27928025754723896, 7) in
  let w24 = put_u56(1, 16100360920053296, 7) in
  let w25 = put_u56(1, 14981075276293427, 7) in
  let w26 = put_u56(1, 28817315859542838, 7) in
  let w27 = put_u56(1, 11532564313957, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27;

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

fn is_floor(ai:int) -> int =
  ((eq_u56(ai, 0, 491495844966, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_check(ai:int) -> int =
  ((eq_u56(ai, 0, 461229090915, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_short(ai:int) -> int =
  ((eq_u56(ai, 0, 27415723063076979, 7) == 1) && (eq_u56(ai, 7, 27756, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

fn is_ceil(ai:int) -> int =
  ((eq_u56(ai, 0, 29113321670665571, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;

fn is_prot(ai:int) -> int =
  ((eq_u56(ai, 0, 32760384694743664, 7) == 1) && (eq_u56(ai, 7, 25701, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
fn mpos(v:int) -> int = (v >= 1 && v <= 1000000000) ? 1 : 0;
fn mnn(v:int) -> int = (v >= 0 && v <= 1000000000) ? 1 : 0;
fn fpos(v:int) -> int = (v >= 1 && v <= 2000000000) ? 1 : 0;
fn aok(v:int) -> int = (v >= 0 && v <= 2000000000) ? 1 : 0;
fn bpok(v:int) -> int = (v >= 0 && v <= 9999) ? 1 : 0;
fn max2(a:int, b:int) -> int = a >= b ? a : b;
fn pnum(c:int, f:int, k:int) -> int = c * (10000 + k) + f * 10000;
fn sden(q:int, m:int) -> int = 10000 - q - m;

fn cg_floor(c:int, f:int, k:int, q:int, m:int) -> int =
  (mpos(c) == 0 || mnn(f) == 0 || bpok(k) == 0 || bpok(q) == 0 || bpok(m) == 0 || q + m >= 10000) ? (0 - 1) :
  (pnum(c, f, k) / sden(q, m));

fn cg_check(s:int, c:int, f:int, k:int, q:int, m:int) -> int =
  (mpos(s) == 0 || mpos(c) == 0 || mnn(f) == 0 || bpok(k) == 0 || bpok(q) == 0 || bpok(m) == 0 || q + m >= 10000) ? (0 - 1) :
  ((s * sden(q, m) >= pnum(c, f, k)) ? 0 : 1);

fn cg_short(s:int, c:int, f:int, k:int, q:int, m:int) -> int =
  (mpos(s) == 0 || mpos(c) == 0 || mnn(f) == 0 || bpok(k) == 0 || bpok(q) == 0 || bpok(m) == 0 || q + m >= 10000) ? (0 - 1) :
  (let lhs = s * sden(q, m) in
   let rhs = pnum(c, f, k) in
   lhs >= rhs ? 0 : ((rhs - lhs) / sden(q, m)));

fn cg_ceil(s:int, f:int, k:int, q:int, m:int) -> int =
  (mpos(s) == 0 || mnn(f) == 0 || bpok(k) == 0 || bpok(q) == 0 || bpok(m) == 0 || q + m >= 10000) ? (0 - 1) :
  (let lhs = s * sden(q, m) in
   let fsc = f * 10000 in
   lhs <= fsc ? (0 - 2) : ((lhs - fsc) / (10000 + k)));

fn cg_prot(ef:int, hmf:int, mf:int, a0:int, a1:int) -> int =
  (fpos(ef) == 0 || (hmf != 0 && hmf != 1) || (hmf == 1 && fpos(mf) == 0) || aok(a0) == 0 || aok(a1) == 0) ? (0 - 1) :
  max2(max2(ef, hmf == 1 ? mf : 0), max2(a0, a1));

effect(write, exit_group)
fn do_eval(d:int) -> int =
  let argc = cli_argc() in
  let n = argc - 3 in
  let lim = n > 6 ? 6 : n in
  let okp = (lim < 1 || parse_i64_ok(3) == 1) && (lim < 2 || parse_i64_ok(4) == 1) &&
            (lim < 3 || parse_i64_ok(5) == 1) && (lim < 4 || parse_i64_ok(6) == 1) &&
            (lim < 5 || parse_i64_ok(7) == 1) && (lim < 6 || parse_i64_ok(8) == 1) in
  okp == false ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = n >= 1 ? parse_i64_val(3) : 0 in let v1 = n >= 2 ? parse_i64_val(4) : 0 in
   let v2 = n >= 3 ? parse_i64_val(5) : 0 in let v3 = n >= 4 ? parse_i64_val(6) : 0 in
   let v4 = n >= 5 ? parse_i64_val(7) : 0 in let v5 = n >= 6 ? parse_i64_val(8) : 0 in
   is_floor(2) == 1 ? (let w = put_i64_ln(1, n < 5 ? (0 - 1) : cg_floor(v0, v1, v2, v3, v4)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_check(2) == 1 ? (let w = put_i64_ln(1, n < 6 ? (0 - 1) : cg_check(v0, v1, v2, v3, v4, v5)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_short(2) == 1 ? (let w = put_i64_ln(1, n < 6 ? (0 - 1) : cg_short(v0, v1, v2, v3, v4, v5)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (is_ceil(2) == 1 ? (let w = put_i64_ln(1, n < 5 ? (0 - 1) : cg_ceil(v0, v1, v2, v3, v4)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (is_prot(2) == 1 ? (let w = put_i64_ln(1, n < 5 ? (0 - 1) : cg_prot(v0, v1, v2, v3, v4)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write, exit_group)
fn cg_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? do_eval(0) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
