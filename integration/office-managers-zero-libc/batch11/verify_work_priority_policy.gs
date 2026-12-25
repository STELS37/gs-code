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
  let w1 = put_u56(1, 21201123975059782, 7) in
  let w2 = put_u56(1, 20638173785903199, 7) in
  let w3 = put_u56(1, 20631576834431316, 7) in
  let w4 = put_u56(1, 23453963049261379, 7) in
  let w5 = put_u56(1, 34186468421365792, 7) in
  let w6 = put_u56(1, 9060191352926781, 7) in
  let w7 = put_u56(1, 17296848832263527, 7) in
  let w8 = put_u56(1, 32686488654131249, 7) in
  let w9 = put_u56(1, 13567137786459247, 7) in
  let w10 = put_u56(1, 28259013969929760, 7) in
  let w11 = put_u56(1, 667709, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 32210704811041381, 7) in
  let w2 = put_u56(1, 32210646027218283, 7) in
  let w3 = put_u56(1, 30521825074705513, 7) in
  let w4 = put_u56(1, 32407195274011497, 7) in
  let w5 = put_u56(1, 16363427936362868, 7) in
  let w6 = put_u56(1, 12422640249688098, 7) in
  let w7 = put_u56(1, 34186468421365794, 7) in
  let w8 = put_u56(1, 28259044202475615, 7) in
  let w9 = put_u56(1, 29029495783701026, 7) in
  let w10 = put_u56(1, 31630146602688885, 7) in
  let w11 = put_u56(1, 16363363243357025, 7) in
  let w12 = put_u56(1, 32773641878646833, 7) in
  let w13 = put_u56(1, 32496484656049249, 7) in
  let w14 = put_u56(1, 12437895552066661, 7) in
  let w15 = put_u56(1, 28259013969929762, 7) in
  let w16 = put_u56(1, 33059162882587170, 7) in
  let w17 = put_u56(1, 27417917471945833, 7) in
  let w18 = put_u56(1, 15237281819800882, 7) in
  let w19 = put_u56(1, 28483065113753392, 7) in
  let w20 = put_u56(1, 28488592803574068, 7) in
  let w21 = put_u56(1, 27360686274798135, 7) in
  let w22 = put_u56(1, 27646353122670181, 7) in
  let w23 = put_u56(1, 13565990154810168, 7) in
  let w24 = put_u56(1, 27975296094582883, 7) in
  let w25 = put_u56(1, 27977491614361138, 7) in
  let w26 = put_u56(1, 28772253129977907, 7) in
  let w27 = put_u56(1, 28765668894795061, 7) in
  let w28 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;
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
fn b_ok(v:int) -> int = (v==0 || v==1) ? 1 : 0;
fn lim_ok(v:int) -> int = (v >= (0 - 1000) && v <= 10000) ? 1 : 0;
fn cnt_ok(v:int) -> int = (v >= 0 && v <= 1000000) ? 1 : 0;
fn ep_ok(v:int) -> int = (v >= 0 && v <= 4000000000) ? 1 : 0;
fn pr_ok(v:int) -> int = (v >= (0 - 10000) && v <= 10000) ? 1 : 0;

fn wp_clamp(r:int) -> int = lim_ok(r)==0 ? (0 - 1) : (r < 1 ? 1 : (r > 20 ? 20 : r));
fn wp_lease(cl:int, he:int, ev:int, etz:int, ee:int, now:int) -> int =
  (b_ok(cl)==0 || b_ok(he)==0 || b_ok(ev)==0 || b_ok(etz)==0 || ep_ok(ee)==0 || ep_ok(now)==0) ? (0 - 1) :
  (cl==0 ? 0 : ((he==0 || ev==0 || etz==0) ? 1 : (ee > now ? 1 : 0)));
fn wp_shown(p:int) -> int = cnt_ok(p)==0 ? (0 - 1) : (p < 16 ? p : 16);
fn wp_rem(p:int) -> int = cnt_ok(p)==0 ? (0 - 1) : (p > 16 ? (p - 16) : 0);
fn wp_more(p:int) -> int = cnt_ok(p)==0 ? (0 - 1) : (p > 16 ? 1 : 0);
fn wp_claim(tm:int, cf:int, wl:int) -> int = (b_ok(tm)==0 || b_ok(cf)==0 || b_ok(wl)==0) ? (0 - 1) : ((tm==1 && cf==1 && wl==0) ? 1 : 0);
fn wp_cmp(pa:int, oa:int, da:int, pb:int, ob:int, db:int) -> int =
  (pr_ok(pa)==0 || b_ok(oa)==0 || ep_ok(da)==0 || pr_ok(pb)==0 || b_ok(ob)==0 || ep_ok(db)==0) ? (0 - 2) :
  (pa > pb ? (0 - 1) : (pa < pb ? 1 : (oa > ob ? (0 - 1) : (oa < ob ? 1 : (da < db ? (0 - 1) : (da > db ? 1 : 0))))));

fn is_m_clamp(ai:int) -> int =
  ((eq_u56(ai, 0, 482871438435, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn is_m_lease(ai:int) -> int =
  ((eq_u56(ai, 0, 435727459692, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn is_m_shown(ai:int) -> int =
  ((eq_u56(ai, 0, 474450192499, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn is_m_rem(ai:int) -> int =
  ((eq_u56(ai, 0, 7169394, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn is_m_more(ai:int) -> int =
  ((eq_u56(ai, 0, 1701998445, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn is_m_claim(ai:int) -> int =
  ((eq_u56(ai, 0, 469919427683, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn is_m_cmp(ai:int) -> int =
  ((eq_u56(ai, 0, 7368035, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn arg_ok(ac:int, idx:int) -> int = idx >= ac ? 1 : parse_i64_ok(idx);
fn arg_v(ac:int, idx:int) -> int = idx >= ac ? 0 : parse_i64_val(idx);

effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (arg_ok(ac,3)==0 || arg_ok(ac,4)==0 || arg_ok(ac,5)==0 || arg_ok(ac,6)==0 || arg_ok(ac,7)==0 || arg_ok(ac,8)==0) ?
    (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0=arg_v(ac,3) in let v1=arg_v(ac,4) in let v2=arg_v(ac,5) in
   let v3=arg_v(ac,6) in let v4=arg_v(ac,7) in let v5=arg_v(ac,8) in
   is_m_clamp(2)==1 ? (let r = n<1 ? (0-1) : wp_clamp(v0) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_m_lease(2)==1 ? (let r = n<6 ? (0-1) : wp_lease(v0,v1,v2,v3,v4,v5) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_m_shown(2)==1 ? (let r = n<1 ? (0-1) : wp_shown(v0) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (is_m_rem(2)==1 ? (let r = n<1 ? (0-1) : wp_rem(v0) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (is_m_more(2)==1 ? (let r = n<1 ? (0-1) : wp_more(v0) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (is_m_claim(2)==1 ? (let r = n<3 ? (0-1) : wp_claim(v0,v1,v2) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
        (is_m_cmp(2)==1 ? (let r = n<6 ? (0-2) : wp_cmp(v0,v1,v2,v3,v4,v5) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
         (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && is_eval(1) == 1 ? do_eval(ac) :
  (ac == 2 && is_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (ac == 2 && is_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
