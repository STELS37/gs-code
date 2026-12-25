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
  let w1 = put_u56(1, 19226358091569478, 7) in
  let w2 = put_u56(1, 23731125899711045, 7) in
  let w3 = put_u56(1, 9099873078304581, 7) in
  let w4 = put_u56(1, 27426356880163152, 7) in
  let w5 = put_u56(1, 14127888935971186, 7) in
  let w6 = put_u56(1, 27432158523175215, 7) in
  let w7 = put_u56(1, 13282311947904114, 7) in
  let w8 = put_u56(1, 27431094779392049, 7) in
  let w9 = put_u56(1, 27415361208073580, 7) in
  let w10 = put_u56(1, 2867790002613353, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31073796903019109, 7) in
  let w2 = put_u56(1, 31372851369108836, 7) in
  let w3 = put_u56(1, 32767020431664500, 7) in
  let w4 = put_u56(1, 32758250074156066, 7) in
  let w5 = put_u56(1, 18383981420639093, 7) in
  let w6 = put_u56(1, 27428563835835219, 7) in
  let w7 = put_u56(1, 32496484656047476, 7) in
  let w8 = put_u56(1, 9618752033416293, 7) in
  let w9 = put_u56(1, 28259001136344425, 7) in
  let w10 = put_u56(1, 28259044202475615, 7) in
  let w11 = put_u56(1, 28539070580996642, 7) in
  let w12 = put_u56(1, 32476757586179180, 7) in
  let w13 = put_u56(1, 12441223753393523, 7) in
  let w14 = put_u56(1, 34177711034296354, 7) in
  let w15 = put_u56(1, 28259044202475615, 7) in
  let w16 = put_u56(1, 27426364813621794, 7) in
  let w17 = put_u56(1, 27426628102809970, 7) in
  let w18 = put_u56(1, 13856193246491507, 7) in
  let w19 = put_u56(1, 32195304214375474, 7) in
  let w20 = put_u56(1, 32496484656051044, 7) in
  let w21 = put_u56(1, 12437886962132069, 7) in
  let w22 = put_u56(1, 26859288608601122, 7) in
  let w23 = put_u56(1, 9680536099578224, 7) in
  let w24 = put_u56(1, 27415369697342010, 7) in
  let w25 = put_u56(1, 13574718269779049, 7) in
  let w26 = put_u56(1, 28556968938644012, 7) in
  let w27 = put_u56(1, 15258139241247583, 7) in
  let w28 = put_u56(1, 15306513486854690, 7) in
  let w29 = put_u56(1, 15253770487282022, 7) in
  let w30 = put_u56(1, 28487668532852535, 7) in
  let w31 = put_u56(1, 15260355527913783, 7) in
  let w32 = put_u56(1, 14744688077648697, 7) in
  let w33 = put_u56(1, 14691886457762660, 7) in
  let w34 = put_u56(1, 14696313760343137, 7) in
  let w35 = put_u56(1, 27412157951206755, 7) in
  let w36 = put_u56(1, 28207298148447586, 7) in
  let w37 = put_u56(1, 2952335558259041, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37;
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
fn qu_check(u:int, r:int, p:int, ep:int, km:int) -> int =
  (u != 0 && u != 1 && u != 2) ? (0 - 1) :
  ((p <= 0 || p > 1000000) ? (0 - 2) :
   ((ep != 0 && ep != p) ? (0 - 3) :
    ((r < 0 || r > 10000000) ? (0 - 4) :
     (u == 2 ? ((km <= 0 || km > 1000000) ? (0 - 5) : 0) : (km != 0 ? (0 - 6) : 0)))));

fn qu_rate(u:int, r:int, p:int, ep:int, km:int) -> int =
  let st = qu_check(u, r, p, ep, km) in
  st != 0 ? st : (u == 0 ? r * 100 : (u == 1 ? r * p : (r * 10000) / km));

fn qu_implied(u:int, q:int, p:int, km:int) -> int =
  (u != 0 && u != 1 && u != 2) ? (0 - 1) :
  ((p <= 0 || p > 1000000) ? (0 - 2) :
   ((q < 0 || q > 10000000) ? (0 - 4) :
    (u == 2 ? ((km <= 0 || km > 1000000) ? (0 - 5) : (q * 100) / km) :
     (km != 0 ? (0 - 6) : (u == 0 ? q : (q * p) / 100)))));

fn clr_check(u:int, r:int, rp:int, pt:int, at:int, ap:int, pkm:int, akm:int) -> int =
  (u != 0 && u != 1 && u != 2) ? 1 :
  ((rp <= 0 || rp > 10000 || ap <= 0 || ap > 10000) ? 2 :
   ((r < 0 || r > 1000000) ? 3 :
    ((pt < 0 || pt > 100000 || at < 0 || at > 100000) ? 4 :
     (u == 2 ? ((pkm <= 0 || pkm > 50000 || akm <= 0 || akm > 50000) ? 5 : 0) :
      ((pkm != 0 || akm != 0) ? 6 : 0)))));

fn clr_delta(u:int, r:int, rp:int, pt:int, at:int, ap:int, pkm:int, akm:int) -> int =
  clr_check(u, r, rp, pt, at, ap, pkm, akm) != 0 ? 0 :
  (let pt_x = (pt * rp) / 100 in
   let at_x = (at * ap) / 100 in
   u == 0 ? r * (at_x - pt_x) :
   (u == 1 ? ((r * rp) * (at - pt)) / 100 :
    (((r * at_x) * akm) / pkm) - r * pt_x));

fn hourly_qv(mode:int, bill:int, rx:int, hx:int) -> int =
  (mode != 0 && mode != 1) ? (0 - 1) :
  (bill != 1 ? (0 - 2) :
   ((rx < 0 || rx > 100000000) ? (0 - 3) :
    ((hx < 0 || hx > 1000000) ? (0 - 4) : (rx * hx) / 100)));

fn is_m_rate(ai:int) -> int =
  ((eq_u56(ai, 0, 1702125938, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn is_m_imp(ai:int) -> int =
  ((eq_u56(ai, 0, 28259001136344425, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
fn is_m_cc(ai:int) -> int =
  ((eq_u56(ai, 0, 28543748660161635, 7) == 1) && (eq_u56(ai, 7, 27491, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
fn is_m_cd(ai:int) -> int =
  ((eq_u56(ai, 0, 30510779257220195, 7) == 1) && (eq_u56(ai, 7, 24948, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
fn is_m_hr(ai:int) -> int =
  ((eq_u56(ai, 0, 133506683727720, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn arg_ok(ac:int, idx:int) -> int = idx >= ac ? 1 : parse_i64_ok(idx);
fn arg_v(ac:int, idx:int) -> int = idx >= ac ? 0 : parse_i64_val(idx);

effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (arg_ok(ac,3)==0 || arg_ok(ac,4)==0 || arg_ok(ac,5)==0 || arg_ok(ac,6)==0 ||
   arg_ok(ac,7)==0 || arg_ok(ac,8)==0 || arg_ok(ac,9)==0 || arg_ok(ac,10)==0) ?
    (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = arg_v(ac,3) in let v1 = arg_v(ac,4) in let v2 = arg_v(ac,5) in let v3 = arg_v(ac,6) in
   let v4 = arg_v(ac,7) in let v5 = arg_v(ac,8) in let v6 = arg_v(ac,9) in let v7 = arg_v(ac,10) in
   (is_m_rate(2) == 1 && n >= 5) ? (let w = put_i64_line(1, qu_rate(v0,v1,v2,v3,v4)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((is_m_imp(2) == 1 && n >= 4) ? (let w = put_i64_line(1, qu_implied(v0,v1,v2,v3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    ((is_m_cc(2) == 1 && n >= 8) ? (let w = put_i64_line(1, clr_check(v0,v1,v2,v3,v4,v5,v6,v7)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     ((is_m_cd(2) == 1 && n >= 8) ? (let w = put_i64_line(1, clr_delta(v0,v1,v2,v3,v4,v5,v6,v7)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      ((is_m_hr(2) == 1 && n >= 4) ? (let w = put_i64_line(1, hourly_qv(v0,v1,v2,v3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && is_eval(1) == 1 ? do_eval(ac) :
  (ac == 2 && is_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (ac == 2 && is_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
