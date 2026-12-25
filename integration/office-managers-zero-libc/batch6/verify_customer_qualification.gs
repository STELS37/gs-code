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
  let w1 = put_u56(1, 23735523711342918, 7) in
  let w2 = put_u56(1, 24014842864422223, 7) in
  let w3 = put_u56(1, 18369855477075009, 7) in
  let w4 = put_u56(1, 18383973169187156, 7) in
  let w5 = put_u56(1, 28555834759861075, 7) in
  let w6 = put_u56(1, 14690777597820275, 7) in
  let w7 = put_u56(1, 32480064745858848, 7) in
  let w8 = put_u56(1, 31371404145276989, 7) in
  let w9 = put_u56(1, 9062390615007604, 7) in
  let w10 = put_u56(1, 17280360352670054, 7) in
  let w11 = put_u56(1, 2608, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 32498690958172773, 7) in
  let w2 = put_u56(1, 31856641719496564, 7) in
  let w3 = put_u56(1, 27981911270646133, 7) in
  let w4 = put_u56(1, 12422756686197857, 7) in
  let w5 = put_u56(1, 32498765033403170, 7) in
  let w6 = put_u56(1, 23453963049384482, 7) in
  let w7 = put_u56(1, 28555834759982114, 7) in
  let w8 = put_u56(1, 28555912040963955, 7) in
  let w9 = put_u56(1, 9618751883977316, 7) in
  let w10 = put_u56(1, 26866998040425831, 7) in
  let w11 = put_u56(1, 9680536099578224, 7) in
  let w12 = put_u56(1, 32773641878648890, 7) in
  let w13 = put_u56(1, 32496484656049249, 7) in
  let w14 = put_u56(1, 12440090280354917, 7) in
  let w15 = put_u56(1, 28259013969929762, 7) in
  let w16 = put_u56(1, 33059162882587170, 7) in
  let w17 = put_u56(1, 27417917471945833, 7) in
  let w18 = put_u56(1, 27340705818359090, 7) in
  let w19 = put_u56(1, 14462122196153698, 7) in
  let w20 = put_u56(1, 13573897055647330, 7) in
  let w21 = put_u56(1, 15825709888190772, 7) in
  let w22 = put_u56(1, 14466520947188279, 7) in
  let w23 = put_u56(1, 14135760432423777, 7) in
  let w24 = put_u56(1, 27639953758629940, 7) in
  let w25 = put_u56(1, 27920115227439154, 7) in
  let w26 = put_u56(1, 13845481577997878, 7) in
  let w27 = put_u56(1, 14183018816155749, 7) in
  let w28 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 171457892, 4) in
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
fn vb(v:int) -> int = (v==0 || v==1) ? 1 : 0;
fn v_cq(n:int, v0:int,v1:int,v2:int,v3:int,v4:int,v5:int,v6:int,v7:int,v8:int,v9:int,v10:int,v11:int) -> int =
  (n>=12 && vb(v0)==1 && vb(v1)==1 && vb(v2)==1 && v3>=0 && v3<=2 && v4>=0 && v4<=2 &&
   v5>=0 && v5<=3 && v6>=0 && v6<=3 && vb(v7)==1 && v8>=0 && v8<=5 &&
   vb(v9)==1 && vb(v10)==1 && vb(v11)==1) ? 1 : 0;
fn can_leg(v3:int,v4:int,v5:int,v6:int,v8:int,v10:int,v11:int) -> int =
  (v6==2 && v10==1 && v11==1 && (v5==2 || v5==3) && (v8==1 || v8==2) && v3==0 && v4==1) ? 1 : 0;
fn can_exc(v3:int,v4:int,v5:int,v6:int,v8:int,v9:int) -> int =
  (v6==2 && v9==1 && v5==3 && v8==1 && v3==0 && v4==1) ? 1 : 0;
fn cq_adm(n:int, v0:int,v1:int,v2:int,v3:int,v4:int,v5:int,v6:int,v7:int,v8:int,v9:int,v10:int,v11:int) -> int =
  v_cq(n,v0,v1,v2,v3,v4,v5,v6,v7,v8,v9,v10,v11)==0 ? (0 - 1) :
  ((v0==0 || v1==0 || v2==0) ? 0 :
   (v5==1 ? 2 :
    ((v8==4 || v8==5) ? 3 :
     ((v6==2 || v6==3) ? (can_exc(v3,v4,v5,v6,v8,v9)==1 ? 5 : (can_leg(v3,v4,v5,v6,v8,v10,v11)==1 ? 6 : 4)) :
      ((v6!=1 || v4!=1 || v3!=0 || v8==0) ? 0 : 1)))));
fn cq_elig(n:int, v0:int,v1:int,v2:int,v3:int,v4:int,v5:int,v6:int,v7:int,v8:int,v9:int,v10:int,v11:int) -> int =
  let a = cq_adm(n,v0,v1,v2,v3,v4,v5,v6,v7,v8,v9,v10,v11) in
  a < 0 ? (0 - 1) : ((a==1 || a==5 || a==6) ? 1 : 0);
fn cq_scope(n:int, v0:int,v1:int,v2:int,v3:int,v4:int,v5:int,v6:int,v7:int,v8:int,v9:int,v10:int,v11:int) -> int =
  let a = cq_adm(n,v0,v1,v2,v3,v4,v5,v6,v7,v8,v9,v10,v11) in
  a < 0 ? (0 - 1) : ((a==1 || a==5) ? 1 : (a==6 ? 2 : 0));
fn cq_flags(n:int, v0:int,v1:int,v2:int,v3:int,v4:int,v5:int,v6:int,v7:int,v8:int,v9:int,v10:int,v11:int) -> int =
  let a = cq_adm(n,v0,v1,v2,v3,v4,v5,v6,v7,v8,v9,v10,v11) in
  a < 0 ? (0 - 1) : ((a==2 || a==3) ? 8 : (a==5 ? 5 : (a==6 ? 7 : (a==1 ? 1 : 0))));

fn is_m_adm(ai:int) -> int =
  ((eq_u56(ai, 0, 29681812081828961, 7) == 1) && (eq_u56(ai, 7, 28271, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
fn is_m_elig(ai:int) -> int =
  ((eq_u56(ai, 0, 30507502330801253, 7) == 1) && (eq_u56(ai, 7, 101, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn is_m_scope(ai:int) -> int =
  ((eq_u56(ai, 0, 435678045043, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn is_m_flags(ai:int) -> int =
  ((eq_u56(ai, 0, 495655677030, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn arg_ok(ac:int, idx:int) -> int = idx >= ac ? 1 : parse_i64_ok(idx);
fn arg_v(ac:int, idx:int) -> int = idx >= ac ? 0 : parse_i64_val(idx);
fn ok_all(ac:int) -> int =
  (arg_ok(ac,3)==1 && arg_ok(ac,4)==1 && arg_ok(ac,5)==1 && arg_ok(ac,6)==1 &&
   arg_ok(ac,7)==1 && arg_ok(ac,8)==1 && arg_ok(ac,9)==1 && arg_ok(ac,10)==1 &&
   arg_ok(ac,11)==1 && arg_ok(ac,12)==1 && arg_ok(ac,13)==1 && arg_ok(ac,14)==1) ? 1 : 0;

effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  ok_all(ac)==0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0=arg_v(ac,3) in let v1=arg_v(ac,4) in let v2=arg_v(ac,5) in let v3=arg_v(ac,6) in
   let v4=arg_v(ac,7) in let v5=arg_v(ac,8) in let v6=arg_v(ac,9) in let v7=arg_v(ac,10) in
   let v8=arg_v(ac,11) in let v9=arg_v(ac,12) in let v10=arg_v(ac,13) in let v11=arg_v(ac,14) in
   is_m_adm(2)==1 ? (let w = put_i64_line(1, cq_adm(n,v0,v1,v2,v3,v4,v5,v6,v7,v8,v9,v10,v11)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_m_elig(2)==1 ? (let w = put_i64_line(1, cq_elig(n,v0,v1,v2,v3,v4,v5,v6,v7,v8,v9,v10,v11)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_m_scope(2)==1 ? (let w = put_i64_line(1, cq_scope(n,v0,v1,v2,v3,v4,v5,v6,v7,v8,v9,v10,v11)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (is_m_flags(2)==1 ? (let w = put_i64_line(1, cq_flags(n,v0,v1,v2,v3,v4,v5,v6,v7,v8,v9,v10,v11)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && is_eval(1) == 1 ? do_eval(ac) :
  (ac == 2 && is_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (ac == 2 && is_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
