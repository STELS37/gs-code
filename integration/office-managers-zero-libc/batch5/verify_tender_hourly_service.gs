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
  ((eq_u56(ai, 0, 1953063287, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 1802661751, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 521509888356, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_m_3(ai:int) -> int =
  ((eq_u56(ai, 0, 126948300911731, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 19226358091569478, 7) in
  let w2 = put_u56(1, 23174747095257669, 7) in
  let w3 = put_u56(1, 24297305702095180, 7) in
  let w4 = put_u56(1, 23434235461583689, 7) in
  let w5 = put_u56(1, 32481168551256147, 7) in
  let w6 = put_u56(1, 33045960337602365, 7) in
  let w7 = put_u56(1, 13564938880840289, 7) in
  let w8 = put_u56(1, 32773641845354799, 7) in
  let w9 = put_u56(1, 28745869045886049, 7) in
  let w10 = put_u56(1, 13578300289739105, 7) in
  let w11 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31073796903019109, 7) in
  let w2 = put_u56(1, 33055065504900452, 7) in
  let w3 = put_u56(1, 32199692703591538, 7) in
  let w4 = put_u56(1, 9618675449686390, 7) in
  let w5 = put_u56(1, 9697097509074035, 7) in
  let w6 = put_u56(1, 9661766251323962, 7) in
  let w7 = put_u56(1, 32481168551256620, 7) in
  let w8 = put_u56(1, 28259044202475615, 7) in
  let w9 = put_u56(1, 33045968743512610, 7) in
  let w10 = put_u56(1, 27426628001100385, 7) in
  let w11 = put_u56(1, 13856193246491507, 7) in
  let w12 = put_u56(1, 27431094779522096, 7) in
  let w13 = put_u56(1, 28555912040963948, 7) in
  let w14 = put_u56(1, 9618764768879204, 7) in
  let w15 = put_u56(1, 9680535981482342, 7) in
  let w16 = put_u56(1, 29684009909628986, 7) in
  let w17 = put_u56(1, 14180850075657588, 7) in
  let w18 = put_u56(1, 28822744814728757, 7) in
  let w19 = put_u56(1, 27923405158627127, 7) in
  let w20 = put_u56(1, 28483287767135539, 7) in
  let w21 = put_u56(1, 14417235378778979, 7) in
  let w22 = put_u56(1, 13620957887476789, 7) in
  let w23 = put_u56(1, 16153163230963300, 7) in
  let w24 = put_u56(1, 28256595816309304, 7) in
  let w25 = put_u56(1, 14978880483963442, 7) in
  let w26 = put_u56(1, 14136640984527974, 7) in
  let w27 = put_u56(1, 9626650428925030, 7) in
  let w28 = put_u56(1, 2685, 2) in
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
   (argc <= 18 || parse_i64_ok(18) == 1) &&
   (argc <= 19 || parse_i64_ok(19) == 1) &&
   (argc <= 20 || parse_i64_ok(20) == 1) &&
   (argc <= 21 || parse_i64_ok(21) == 1) &&
   (argc <= 22 || parse_i64_ok(22) == 1) &&
   (argc <= 23 || parse_i64_ok(23) == 1) &&
   (argc <= 24 || parse_i64_ok(24) == 1) &&
   (argc <= 25 || parse_i64_ok(25) == 1) &&
   (argc <= 26 || parse_i64_ok(26) == 1) &&
   (argc <= 27 || parse_i64_ok(27) == 1) &&
   (argc <= 28 || parse_i64_ok(28) == 1)) ? 1 : 0;
fn clamp_i64(v:int, lo:int, hi:int) -> int = v < lo ? lo : (v > hi ? hi : v);

fn hv_status_at(off:int) -> int =
  let days = parse_i64_val(off + 0) in let avail = parse_i64_val(off + 1) in
  let active = parse_i64_val(off + 2) in let driver_h = parse_i64_val(off + 3) in
  let phys_w = parse_i64_val(off + 4) in let phys_s = parse_i64_val(off + 5) in
  let paid_w = parse_i64_val(off + 6) in let paid_s = parse_i64_val(off + 7) in
  let diesel_p = parse_i64_val(off + 8) in let diesel_w = parse_i64_val(off + 9) in
  let diesel_s = parse_i64_val(off + 10) in let driver_p = parse_i64_val(off + 11) in
  let maint_w = parse_i64_val(off + 12) in let maint_s = parse_i64_val(off + 13) in
  let truck_p = parse_i64_val(off + 14) in let admin_p = parse_i64_val(off + 15) in
  let mob_p = parse_i64_val(off + 16) in let fin_days = parse_i64_val(off + 17) in
  let fin_bp = parse_i64_val(off + 18) in let risk_bp = parse_i64_val(off + 19) in
  let tgt_bp = parse_i64_val(off + 20) in let min_bp = parse_i64_val(off + 21) in
  let vat_bp = parse_i64_val(off + 22) in let guar = parse_i64_val(off + 23) in
  let has_refs = parse_i64_val(off + 24) in let guar_ok = parse_i64_val(off + 25) in
  days <= 0 || avail <= 0 || active <= 0 || driver_h <= 0 || diesel_p <= 0 || driver_p <= 0 ||
  phys_w < 0 || phys_s < 0 || paid_w < 0 || paid_s < 0 ||
  diesel_w < 0 || diesel_s < 0 || maint_w < 0 || maint_s < 0 ||
  truck_p < 0 || admin_p < 0 || mob_p < 0 || fin_days < 0 ||
  fin_bp < 0 || risk_bp < 0 || tgt_bp < 0 || min_bp < 0 || vat_bp < 0 || guar < 0 ? 2 :
  (days > 366 || active > avail ? 1 :
   (phys_w + phys_s > active * 2400 || paid_w + paid_s > avail * 2400 ? 3 :
    (phys_w + phys_s > driver_h ? 4 :
     (guar > paid_w + paid_s ? 5 :
      (fin_bp > 20000 || risk_bp > 20000 || vat_bp > 10000 || tgt_bp >= 10000 || min_bp >= 10000 ? 6 :
       (min_bp > tgt_bp ? 7 :
        (has_refs != 1 ? 8 : (guar_ok != 1 ? 9 : 0))))))));

fn hv_daily_at(off:int) -> int =
  hv_status_at(off) != 0 ? (0 - 1) :
  (let days = clamp_i64(parse_i64_val(off + 0), 1, 366) in
   let avail = clamp_i64(parse_i64_val(off + 1), 1, 1000) in
   let driver_h = clamp_i64(parse_i64_val(off + 3), 1, 2400000) in
   let phys_w = clamp_i64(parse_i64_val(off + 4), 0, 2400000) in
   let phys_s = clamp_i64(parse_i64_val(off + 5), 0, 2400000) in
   let diesel_p = clamp_i64(parse_i64_val(off + 8), 1, 1000000) in
   let diesel_w = clamp_i64(parse_i64_val(off + 9), 0, 100000) in
   let diesel_s = clamp_i64(parse_i64_val(off + 10), 0, 100000) in
   let driver_p = clamp_i64(parse_i64_val(off + 11), 1, 10000000) in
   let maint_w = clamp_i64(parse_i64_val(off + 12), 0, 1000000) in
   let maint_s = clamp_i64(parse_i64_val(off + 13), 0, 1000000) in
   let truck_p = clamp_i64(parse_i64_val(off + 14), 0, 10000000) in
   let admin_p = clamp_i64(parse_i64_val(off + 15), 0, 100000000) in
   let mob_p = clamp_i64(parse_i64_val(off + 16), 0, 100000000) in
   let diesel_cost = ((phys_w * diesel_w + phys_s * diesel_s) * diesel_p) / 10000 in
   let maint_cost = phys_w * maint_w + phys_s * maint_s in
   let driver_cost = (driver_h * driver_p) / 100 in
   let fixed_cost = (avail * truck_p + admin_p) * 100 + (mob_p * 100) / days in
   diesel_cost + maint_cost + driver_cost + fixed_cost);

fn hv_mode_at(off:int, mode:int) -> int =
  hv_status_at(off) != 0 ? (0 - 1) :
  (let paid_w = clamp_i64(parse_i64_val(off + 6), 0, 2400000) in
   let paid_s = clamp_i64(parse_i64_val(off + 7), 0, 2400000) in
   let paid_total = paid_w + paid_s in
   let payable = mode == 0 ? paid_w : paid_s in
   payable == 0 || paid_total == 0 ? 0 :
   (let days = clamp_i64(parse_i64_val(off + 0), 1, 366) in
    let avail = clamp_i64(parse_i64_val(off + 1), 1, 1000) in
    let driver_h = clamp_i64(parse_i64_val(off + 3), 1, 2400000) in
    let phys_w = clamp_i64(parse_i64_val(off + 4), 0, 2400000) in
    let phys_s = clamp_i64(parse_i64_val(off + 5), 0, 2400000) in
    let diesel_p = clamp_i64(parse_i64_val(off + 8), 1, 1000000) in
    let diesel_w = clamp_i64(parse_i64_val(off + 9), 0, 100000) in
    let diesel_s = clamp_i64(parse_i64_val(off + 10), 0, 100000) in
    let driver_p = clamp_i64(parse_i64_val(off + 11), 1, 10000000) in
    let maint_w = clamp_i64(parse_i64_val(off + 12), 0, 1000000) in
    let maint_s = clamp_i64(parse_i64_val(off + 13), 0, 1000000) in
    let truck_p = clamp_i64(parse_i64_val(off + 14), 0, 10000000) in
    let admin_p = clamp_i64(parse_i64_val(off + 15), 0, 100000000) in
    let mob_p = clamp_i64(parse_i64_val(off + 16), 0, 100000000) in
    let fin_days = clamp_i64(parse_i64_val(off + 17), 0, 3660) in
    let fin_bp = clamp_i64(parse_i64_val(off + 18), 0, 20000) in
    let risk_bp = clamp_i64(parse_i64_val(off + 19), 0, 20000) in
    let tgt_bp = clamp_i64(parse_i64_val(off + 20), 0, 9999) in
    let shared_daily = (driver_h * driver_p) / 100 + (avail * truck_p + admin_p) * 100 + (mob_p * 100) / days in
    let alloc_w = (mode == 0 || paid_w == 0) ? 1 : 0 in
    let alloc_s = (mode == 1 || paid_s == 0) ? 1 : 0 in
    let md_x = (alloc_w == 1 ? phys_w * diesel_w : 0) + (alloc_s == 1 ? phys_s * diesel_s : 0) in
    let mode_diesel = (md_x * diesel_p) / 10000 in
    let mode_maint = (alloc_w == 1 ? phys_w * maint_w : 0) + (alloc_s == 1 ? phys_s * maint_s : 0) in
    let direct_hr = clamp_i64((shared_daily * 100) / paid_total + ((mode_diesel + mode_maint) * 100) / payable, 0, 100000000) in
    let finance_hr = (direct_hr * fin_bp * fin_days) / 3650000 in
    let economic_hr = direct_hr + finance_hr in
    (economic_hr * (10000 + risk_bp)) / (10000 - tgt_bp)));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (eq_m_3(2) == 1 ? (let v = argc < 29 ? (0 - 1) : hv_status_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_2(2) == 1 ? (let v = argc < 29 ? (0 - 1) : hv_daily_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = argc < 29 ? (0 - 1) : hv_mode_at(3, 0) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = argc < 29 ? (0 - 1) : hv_mode_at(3, 1) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
