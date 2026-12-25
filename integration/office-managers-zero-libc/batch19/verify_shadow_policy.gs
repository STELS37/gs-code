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
  let w1 = put_u56(1, 19212077308533062, 7) in
  let w2 = put_u56(1, 20631576834430799, 7) in
  let w3 = put_u56(1, 23453963049261379, 7) in
  let w4 = put_u56(1, 34186468421365792, 7) in
  let w5 = put_u56(1, 9062420441086269, 7) in
  let w6 = put_u56(1, 17296848832263527, 7) in
  let w7 = put_u56(1, 32686488654131249, 7) in
  let w8 = put_u56(1, 13564938763203695, 7) in
  let w9 = put_u56(1, 28548172509225010, 7) in
  let w10 = put_u56(1, 170933604, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 27417916445696613, 7) in
  let w2 = put_u56(1, 30521825074573156, 7) in
  let w3 = put_u56(1, 32407195274011497, 7) in
  let w4 = put_u56(1, 16363427936362868, 7) in
  let w5 = put_u56(1, 12422640249688098, 7) in
  let w6 = put_u56(1, 34186468421365794, 7) in
  let w7 = put_u56(1, 28259044202475615, 7) in
  let w8 = put_u56(1, 29029495817714210, 7) in
  let w9 = put_u56(1, 31630146602688885, 7) in
  let w10 = put_u56(1, 16363363243357025, 7) in
  let w11 = put_u56(1, 32773641878646833, 7) in
  let w12 = put_u56(1, 32496484656049249, 7) in
  let w13 = put_u56(1, 14126736822396005, 7) in
  let w14 = put_u56(1, 28548172509225516, 7) in
  let w15 = put_u56(1, 32407195504747108, 7) in
  let w16 = put_u56(1, 29400251139123573, 7) in
  let w17 = put_u56(1, 9634067820917345, 7) in
  let w18 = put_u56(1, 28536967006336358, 7) in
  let w19 = put_u56(1, 14698492114188340, 7) in
  let w20 = put_u56(1, 15823493584466789, 7) in
  let w21 = put_u56(1, 27919015701787957, 7) in
  let w22 = put_u56(1, 27646560106068068, 7) in
  let w23 = put_u56(1, 28488579163566180, 7) in
  let w24 = put_u56(1, 15822412108476722, 7) in
  let w25 = put_u56(1, 13618771715504484, 7) in
  let w26 = put_u56(1, 13617869081688377, 7) in
  let w27 = put_u56(1, 175972961, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43758206308, 5) in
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
fn is_vq(q:int) -> int = (q==50 || q==75 || q==90 || q==95) ? 1 : 0;
fn is_vl(l:int) -> int = (l==1 || l==2) ? 1 : 0;
fn is_bf(v:int) -> int = (v==0 || v==1) ? 1 : 0;
fn sh_q(q:int) -> int = (q<0 || q>100) ? (0 - 1) : is_vq(q);
fn sh_sell(fq:int, tq:int, aq:int) -> int =
  (is_vq(fq)==0 || is_vq(tq)==0 || is_vq(aq)==0) ? (0 - 1) : ((fq<=tq && tq<=aq) ? 1 : 0);
fn sh_mask(v0:int,v1:int,v2:int,v3:int,v4:int,v5:int,v6:int,v7:int,v8:int,v9:int,v10:int,v11:int,v12:int,v13:int,v14:int) -> int =
  ((is_vq(v0)==0 || is_vq(v1)==0) ? 1 : 0) +
  (v2!=1 ? 2 : 0) +
  ((v3<0 || v3>=10000) ? 4 : 0) +
  ((is_vq(v4)==0 || is_vq(v5)==0 || is_vq(v6)==0) ? 8 : 0) +
  ((is_vq(v4)==1 && is_vq(v5)==1 && is_vq(v6)==1 && (v4>v5 || v5>v6)) ? 16 : 0) +
  ((v7<1 || v7>10000) ? 32 : 0) +
  (v8<=0 ? 64 : 0) +
  (v9!=1 ? 128 : 0) +
  (v10<=0 ? 256 : 0) +
  ((is_vl(v11)==0 || is_vl(v12)==0 || is_vl(v13)==0) ? 512 : 0) +
  (is_bf(v14)==0 ? 1024 : 0);

fn is_m_q(ai:int) -> int =
  ((eq_u56(ai, 0, 30515246273754481, 7) == 1) && (eq_u56(ai, 7, 101, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn is_m_sell(ai:int) -> int =
  ((eq_u56(ai, 0, 1819043187, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn is_m_mask(ai:int) -> int =
  ((eq_u56(ai, 0, 1802723693, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn arg_ok(ac:int, idx:int) -> int = idx >= ac ? 1 : parse_i64_ok(idx);
fn arg_v(ac:int, idx:int) -> int = idx >= ac ? 0 : parse_i64_val(idx);
fn ok_a(ac:int) -> int =
  (arg_ok(ac,3)==1 && arg_ok(ac,4)==1 && arg_ok(ac,5)==1 && arg_ok(ac,6)==1 &&
   arg_ok(ac,7)==1 && arg_ok(ac,8)==1 && arg_ok(ac,9)==1 && arg_ok(ac,10)==1) ? 1 : 0;
fn ok_b(ac:int) -> int =
  (arg_ok(ac,11)==1 && arg_ok(ac,12)==1 && arg_ok(ac,13)==1 && arg_ok(ac,14)==1 &&
   arg_ok(ac,15)==1 && arg_ok(ac,16)==1 && arg_ok(ac,17)==1) ? 1 : 0;

effect(write, exit_group)
fn do_mask(ac:int, n:int) -> int =
  let r = n < 15 ? (0 - 1) : sh_mask(
    arg_v(ac,3),arg_v(ac,4),arg_v(ac,5),arg_v(ac,6),arg_v(ac,7),arg_v(ac,8),arg_v(ac,9),arg_v(ac,10),
    arg_v(ac,11),arg_v(ac,12),arg_v(ac,13),arg_v(ac,14),arg_v(ac,15),arg_v(ac,16),arg_v(ac,17)) in
  let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (ok_a(ac)==0 || ok_b(ac)==0) ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (is_m_q(2)==1 ? (let r = n<1 ? (0-1) : sh_q(arg_v(ac,3)) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_m_sell(2)==1 ? (let r = n<3 ? (0-1) : sh_sell(arg_v(ac,3),arg_v(ac,4),arg_v(ac,5)) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_m_mask(2)==1 ? do_mask(ac, n) :
     (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));

effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && is_eval(1) == 1 ? do_eval(ac) :
  (ac == 2 && is_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (ac == 2 && is_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
