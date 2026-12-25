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
  ((eq_u56(ai, 0, 521392779117, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 30822, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 1852793701, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_3(ai:int) -> int =
  ((eq_u56(ai, 0, 7889268, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 26837160399165766, 7) in
  let w2 = put_u56(1, 20639213051402310, 7) in
  let w3 = put_u56(1, 9098816297902163, 7) in
  let w4 = put_u56(1, 17303514471620976, 7) in
  let w5 = put_u56(1, 29027339726698033, 7) in
  let w6 = put_u56(1, 14141314651283829, 7) in
  let w7 = put_u56(1, 31371404078362420, 7) in
  let w8 = put_u56(1, 9060200181686644, 7) in
  let w9 = put_u56(1, 17280360352670054, 7) in
  let w10 = put_u56(1, 2608, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 33884148623614565, 7) in
  let w2 = put_u56(1, 32476696619279917, 7) in
  let w3 = put_u56(1, 32777687904973673, 7) in
  let w4 = put_u56(1, 9634068848538721, 7) in
  let w5 = put_u56(1, 9618675146637648, 7) in
  let w6 = put_u56(1, 27426627917931365, 7) in
  let w7 = put_u56(1, 13856193246491507, 7) in
  let w8 = put_u56(1, 30785743175691312, 7) in
  let w9 = put_u56(1, 27426628101828207, 7) in
  let w10 = put_u56(1, 15263568130044787, 7) in
  let w11 = put_u56(1, 32767037280363052, 7) in
  let w12 = put_u56(1, 28555912040963961, 7) in
  let w13 = put_u56(1, 9618760473911908, 7) in
  let w14 = put_u56(1, 26866998040425831, 7) in
  let w15 = put_u56(1, 9680536099578224, 7) in
  let w16 = put_u56(1, 31371412534211130, 7) in
  let w17 = put_u56(1, 32476757586895220, 7) in
  let w18 = put_u56(1, 13568223171863923, 7) in
  let w19 = put_u56(1, 28548172509225516, 7) in
  let w20 = put_u56(1, 32407195504747108, 7) in
  let w21 = put_u56(1, 29400251139123573, 7) in
  let w22 = put_u56(1, 9634067820917345, 7) in
  let w23 = put_u56(1, 14417007745262641, 7) in
  let w24 = put_u56(1, 16156470305698658, 7) in
  let w25 = put_u56(1, 27412354848667953, 7) in
  let w26 = put_u56(1, 13621176964638262, 7) in
  let w27 = put_u56(1, 13622267882975542, 7) in
  let w28 = put_u56(1, 28210411295172148, 7) in
  let w29 = put_u56(1, 28206194395264102, 7) in
  let w30 = put_u56(1, 14414830210593636, 7) in
  let w31 = put_u56(1, 28254387434763108, 7) in
  let w32 = put_u56(1, 175972961, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 27415361241628004, 7) in
  let w4 = put_u56(1, 2867790002613353, 7) in
  w0 + w1 + w2 + w3 + w4;
effect(write)
fn put_err_parse(d:int) -> int =
  let w0 = put_u56(2, 33335445044744773, 7) in
  let w1 = put_u56(2, 31077835282672737, 7) in
  let w2 = put_u56(2, 11486443824500, 6) in
  w0 + w1 + w2;
effect(write)
fn put_err_mode(d:int) -> int =
  let w0 = put_u56(2, 30239271840535109, 7) in
  let w1 = put_u56(2, 33325237218537326, 7) in
  let w2 = put_u56(2, 29117685486873697, 7) in
  let w3 = put_u56(2, 685157, 3) in
  w0 + w1 + w2 + w3;
effect(write)
fn put_err_missing(d:int) -> int =
  let w0 = put_u56(2, 32485539736343109, 7) in
  let w1 = put_u56(2, 33325237100505459, 7) in
  let w2 = put_u56(2, 29117685486873697, 7) in
  let w3 = put_u56(2, 685157, 3) in
  w0 + w1 + w2 + w3;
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
fn min2(a:int, b:int) -> int = a <= b ? a : b;
fn max2(a:int, b:int) -> int = a >= b ? a : b;
fn trd(num:int, den:int) -> int =
  den <= 0 || num <= 0 || num > 4000000000000000000 || den > 1000000000000 ? 0 : ((num + (den / 2)) / den);

fn tax_val_at(off:int) -> int =
  let tt = parse_i64_val(off + 0) in let inc = parse_i64_val(off + 1) in
  let rec = parse_i64_val(off + 2) in let eb = parse_i64_val(off + 3) in
  let rb = parse_i64_val(off + 4) in
  tt < 0 || tt > 6 ? 1 : (inc < 0 || inc > 3 ? 2 : (rec < 0 || rec > 4 ? 3 :
   (eb < 0 || eb > 3 ? 4 : (rb < 0 || rb > 10000 ? 5 :
    (tt == 0 && rb != 0 ? 6 : (tt == 0 && eb != 0 && eb != 1 ? 7 :
     (tt == 6 || inc == 3 || rec == 4 ? 8 : (rec == 3 ? 9 :
      (tt != 0 && inc != 0 && tt != 1 && tt != 2 && tt != 3 ? 10 :
       (tt != 0 && inc != 0 && rec != 1 && rec != 2 ? 3 : 0))))))))));

fn econ_at(off:int) -> int =
  let amt = parse_i64_val(off + 0) in
  amt <= 0 || amt > 1000000000 ? (0 - 1) :
  (let code = tax_val_at(off + 1) in
   code != 0 ? ((0 - 100) - code) :
   (let tt = parse_i64_val(off + 1) in let inc = parse_i64_val(off + 2) in
    let rec = parse_i64_val(off + 3) in let rb = parse_i64_val(off + 5) in
    let a = max2(1, min2(amt, 1000000000)) in
    let r = max2(0, min2(rb, 10000)) in
    tt == 0 || inc == 0 ? a :
    (rec == 1 ? (inc == 1 ? trd(a * 10000, 10000 + r) : a) :
     (inc == 1 ? a : trd(a * (10000 + r), 10000)))));

fn fx_val_at(off:int) -> int =
  let dir = parse_i64_val(off + 0) in let rate = parse_i64_val(off + 1) in
  let hsr = parse_i64_val(off + 2) in let obs = parse_i64_val(off + 3) in
  let ref = parse_i64_val(off + 4) in let vf = parse_i64_val(off + 5) in
  let vu = parse_i64_val(off + 6) in let ma = parse_i64_val(off + 7) in
  let hist = parse_i64_val(off + 8) in
  dir < 0 || dir > 2 ? 1 : (dir == 0 ? 0 :
   (rate <= 0 || rate > 10000000 ? 2 : (hsr != 1 ? 3 : (ma <= 0 ? 7 :
    (obs > ref + 10 ? 4 :
     (hist == 1 && (vf != 0 || vu != 0) ?
       ((vf == 0 || vu == 0 || vu <= vf) ? 5 : ((ref < vf || ref >= vu) ? 6 : 0)) :
      (hist == 1 ? ((ref - obs > ma) ? 6 : 0) :
       (vu != 0 && vu <= obs ? 5 :
        (let lim = vu != 0 ? min2(obs + ma, vu) : (obs + ma) in
         ref >= lim ? 6 : 0)))))))));

fn money_at(off:int) -> int =
  let econ = econ_at(off) in
  econ < 0 ? econ :
  (let fxc = fx_val_at(off + 6) in
   fxc != 0 ? ((0 - 200) - fxc) :
   (let dir = parse_i64_val(off + 6) in
    let rate = parse_i64_val(off + 7) in
    let e = max2(0, min2(econ, 2000000000)) in
    let fxr = max2(1, min2(rate, 10000000)) in
    dir == 0 ? e : (dir == 1 ? trd(e * fxr, 10000) : trd(e * 10000, fxr))));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_missing(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (eq_m_3(2) == 1 ? (let v = argc < 8 ? (0 - 1) : tax_val_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_2(2) == 1 ? (let v = argc < 9 ? (0 - 1) : econ_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = argc < 12 ? (0 - 1) : fx_val_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = argc < 18 ? (0 - 1) : money_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
