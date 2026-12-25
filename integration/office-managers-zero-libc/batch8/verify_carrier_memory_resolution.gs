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
fn eq_existing(ai:int) -> int =
  ((eq_u56(ai, 0, 31078196311586917, 7) == 1) && (eq_u56(ai, 7, 103, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn eq_conflict(ai:int) -> int =
  ((eq_u56(ai, 0, 27981936990252899, 7) == 1) && (eq_u56(ai, 7, 116, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn eq_weak(ai:int) -> int =
  ((eq_u56(ai, 0, 1801545079, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_person(ai:int) -> int =
  ((eq_u56(ai, 0, 121424957302128, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_score(ai:int) -> int =
  ((eq_u56(ai, 0, 435711599475, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 23171388346947910, 7) in
  let w2 = put_u56(1, 21749771820746057, 7) in
  let w3 = put_u56(1, 23438643156308559, 7) in
  let w4 = put_u56(1, 22042224549514319, 7) in
  let w5 = put_u56(1, 31560739642757152, 7) in
  let w6 = put_u56(1, 14422815665648225, 7) in
  let w7 = put_u56(1, 33045960237199153, 7) in
  let w8 = put_u56(1, 13846413857550945, 7) in
  let w9 = put_u56(1, 32773641845420335, 7) in
  let w10 = put_u56(1, 28745847621381217, 7) in
  let w11 = put_u56(1, 13578300289739105, 7) in
  let w12 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 32195225748906597, 7) in
  let w2 = put_u56(1, 28549014607980914, 7) in
  let w3 = put_u56(1, 28554512284413805, 7) in
  let w4 = put_u56(1, 31359671322046323, 7) in
  let w5 = put_u56(1, 27431110584312430, 7) in
  let w6 = put_u56(1, 22555631218292084, 7) in
  let w7 = put_u56(1, 31562770341385025, 7) in
  let w8 = put_u56(1, 31630172640342625, 7) in
  let w9 = put_u56(1, 16363363243357025, 7) in
  let w10 = put_u56(1, 27432158556336435, 7) in
  let w11 = put_u56(1, 32476757587354738, 7) in
  let w12 = put_u56(1, 13846399613691251, 7) in
  let w13 = put_u56(1, 30506450198733356, 7) in
  let w14 = put_u56(1, 28259044202475615, 7) in
  let w15 = put_u56(1, 28748020840675874, 7) in
  let w16 = put_u56(1, 16363363242895713, 7) in
  let w17 = put_u56(1, 32767050462145584, 7) in
  let w18 = put_u56(1, 14973567711272805, 7) in
  let w19 = put_u56(1, 15534132779688502, 7) in
  let w20 = put_u56(1, 16097083021145911, 7) in
  let w21 = put_u56(1, 13620966477686113, 7) in
  let w22 = put_u56(1, 27974210323691830, 7) in
  let w23 = put_u56(1, 15254861422999348, 7) in
  let w24 = put_u56(1, 14977973474124641, 7) in
  let w25 = put_u56(1, 14743597075542835, 7) in
  let w26 = put_u56(1, 14182841833634103, 7) in
  let w27 = put_u56(1, 14409319754117218, 7) in
  let w28 = put_u56(1, 35221984013203252, 7) in
  let w29 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29;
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
fn b_ok(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn id_ok(v:int) -> int = (v >= 0 && v <= 1000000000) ? 1 : 0;
fn cnt_ok(v:int) -> int = (v >= 0 && v <= 1000000) ? 1 : 0;
fn cm_existing(ati:int, ref:int, ph:int, pcc:int, hp:int, hr:int, wo:int) -> int =
  (id_ok(ati) == 0 || id_ok(ref) == 0 || id_ok(ph) == 0 || b_ok(pcc) == 0 || b_ok(hp) == 0 || b_ok(hr) == 0 || b_ok(wo) == 0) ? (0 - 1) :
  ((ati > 0 && ref > 0 && ati != ref) ? 10 :
   ((ati > 0 || ref > 0) ? ((hp == 1 && ph > 0 && ph != (ati > 0 ? ati : ref)) ? 11 : 1) :
    ((hp == 1 && ph > 0) ? (pcc == 1 ? 12 : 2) :
     ((hp == 0 && hr == 0 && wo == 1) ? 3 : 0))));
fn cm_conflict(rt:int, sub:int, ck:int, ak:int) -> int =
  (b_ok(rt) == 0 || b_ok(sub) == 0 || ck < 0 || ck > 10 || ak < 0 || ak > 10) ? (0 - 1) :
  (rt == 0 ? 0 : (sub == 1 ? 1 : ((ck >= 1 && ck <= 7) ? 1 : (((ck == 8 || ck == 9) && ak >= 1 && ak <= 9) ? 1 : 0))));
fn cm_weak(hp:int, hr:int, cm:int, cc:int) -> int =
  (b_ok(hp) == 0 || b_ok(hr) == 0 || b_ok(cm) == 0 || cnt_ok(cc) == 0) ? (0 - 1) :
  ((hp == 0 && hr == 0 && cm == 1 && cc <= 1) ? 1 : 0);
fn cm_person(hp:int, pa:int, pd:int, oa:int, ha:int, sc:int) -> int =
  (b_ok(hp) == 0 || b_ok(pa) == 0 || b_ok(pd) == 0 || b_ok(oa) == 0 || b_ok(ha) == 0 || cnt_ok(sc) == 0) ? (0 - 1) :
  (hp == 1 ? (pa == 1 ? 1 : (pd == 1 ? 2 : 0)) : (oa == 1 ? 3 : (ha == 1 ? 0 : (sc == 1 ? 4 : 0))));
fn cm_score(st:int, ph:int, em:int, ms:int, cf:int) -> int =
  (b_ok(st) == 0 || b_ok(ph) == 0 || b_ok(em) == 0 || b_ok(ms) == 0 || b_ok(cf) == 0) ? (0 - 1) :
  (cf == 1 ? 0 : (st * 50 + ph * 30 + em * 10 + ms * 10));
effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (n >= 1 && parse_i64_ok(3) == 0) || (n >= 2 && parse_i64_ok(4) == 0) || (n >= 3 && parse_i64_ok(5) == 0) ||
  (n >= 4 && parse_i64_ok(6) == 0) || (n >= 5 && parse_i64_ok(7) == 0) || (n >= 6 && parse_i64_ok(8) == 0) ||
  (n >= 7 && parse_i64_ok(9) == 0)
  ? finish(put_err_parse(0), 2) :
  (let v0 = n >= 1 ? parse_i64_val(3) : 0 in let v1 = n >= 2 ? parse_i64_val(4) : 0 in
   let v2 = n >= 3 ? parse_i64_val(5) : 0 in let v3 = n >= 4 ? parse_i64_val(6) : 0 in
   let v4 = n >= 5 ? parse_i64_val(7) : 0 in let v5 = n >= 6 ? parse_i64_val(8) : 0 in
   let v6 = n >= 7 ? parse_i64_val(9) : 0 in
   eq_existing(2) == 1 ? finish(put_i64_line(1, n < 7 ? (0 - 1) : cm_existing(v0,v1,v2,v3,v4,v5,v6)), 0) :
   (eq_conflict(2) == 1 ? finish(put_i64_line(1, n < 4 ? (0 - 1) : cm_conflict(v0,v1,v2,v3)), 0) :
    (eq_weak(2) == 1 ? finish(put_i64_line(1, n < 4 ? (0 - 1) : cm_weak(v0,v1,v2,v3)), 0) :
     (eq_person(2) == 1 ? finish(put_i64_line(1, n < 6 ? (0 - 1) : cm_person(v0,v1,v2,v3,v4,v5)), 0) :
      (eq_score(2) == 1 ? finish(put_i64_line(1, n < 5 ? (0 - 1) : cm_score(v0,v1,v2,v3,v4)), 0) :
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
