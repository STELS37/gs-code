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
fn eq_fit(ai:int) -> int =
  ((eq_u56(ai, 0, 7629158, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn eq_delta(ai:int) -> int =
  ((eq_u56(ai, 0, 418565088612, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_umask(ai:int) -> int =
  ((eq_u56(ai, 0, 461497265525, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_app(ai:int) -> int =
  ((eq_u56(ai, 0, 7368801, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn eq_locked(ai:int) -> int =
  ((eq_u56(ai, 0, 110386756153196, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 21196665446684998, 7) in
  let w2 = put_u56(1, 21760770962572639, 7) in
  let w3 = put_u56(1, 20631576834425673, 7) in
  let w4 = put_u56(1, 23453963049261379, 7) in
  let w5 = put_u56(1, 34186468421365792, 7) in
  let w6 = put_u56(1, 9068983151505725, 7) in
  let w7 = put_u56(1, 17296848832263527, 7) in
  let w8 = put_u56(1, 32686488654131249, 7) in
  let w9 = put_u56(1, 15817838088516719, 7) in
  let w10 = put_u56(1, 28259013969929760, 7) in
  let w11 = put_u56(1, 667709, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31069321547096677, 7) in
  let w2 = put_u56(1, 31365147102883179, 7) in
  let w3 = put_u56(1, 30521825073260909, 7) in
  let w4 = put_u56(1, 32407195274011497, 7) in
  let w5 = put_u56(1, 16363427936362868, 7) in
  let w6 = put_u56(1, 12422640249688098, 7) in
  let w7 = put_u56(1, 27426628018202146, 7) in
  let w8 = put_u56(1, 13856193246491507, 7) in
  let w9 = put_u56(1, 30227152714738736, 7) in
  let w10 = put_u56(1, 32496484656047205, 7) in
  let w11 = put_u56(1, 9618752033416293, 7) in
  let w12 = put_u56(1, 32476757587161185, 7) in
  let w13 = put_u56(1, 12442323265021299, 7) in
  let w14 = put_u56(1, 34186468421365794, 7) in
  let w15 = put_u56(1, 28259044202475615, 7) in
  let w16 = put_u56(1, 29029495917853218, 7) in
  let w17 = put_u56(1, 31630146602688885, 7) in
  let w18 = put_u56(1, 16363363243357025, 7) in
  let w19 = put_u56(1, 32773641878646833, 7) in
  let w20 = put_u56(1, 32496484656049249, 7) in
  let w21 = put_u56(1, 12446687350121573, 7) in
  let w22 = put_u56(1, 28259013969929762, 7) in
  let w23 = put_u56(1, 33059162882587170, 7) in
  let w24 = put_u56(1, 27417917471945833, 7) in
  let w25 = put_u56(1, 15800231773222194, 7) in
  let w26 = put_u56(1, 14749055992738918, 7) in
  let w27 = put_u56(1, 14131358124433712, 7) in
  let w28 = put_u56(1, 28257686704960311, 7) in
  let w29 = put_u56(1, 28817329569751602, 7) in
  let w30 = put_u56(1, 28770049764517429, 7) in
  let w31 = put_u56(1, 27692511219692388, 7) in
  let w32 = put_u56(1, 27695819153171512, 7) in
  let w33 = put_u56(1, 13617881949562168, 7) in
  let w34 = put_u56(1, 14409328390911077, 7) in
  let w35 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 27415361174453604, 7) in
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
fn bool_ok(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn tri_ok(v:int) -> int = (v >= 0 && v <= 2) ? 1 : 0;
fn cost_pair_ok(st:int, amt:int) -> int =
  (st >= 0 && st <= 3 && amt >= 0 && amt <= 1000000000 && (st == 3 ? amt >= 0 : amt == 0)) ? 1 : 0;

fn bank_valid_at(off:int) -> int =
  let v0 = parse_i64_val(off) in let v1 = parse_i64_val(off + 1) in let v2 = parse_i64_val(off + 2) in
  let v3 = parse_i64_val(off + 3) in let v4 = parse_i64_val(off + 4) in let v5 = parse_i64_val(off + 5) in
  let v6 = parse_i64_val(off + 6) in let v7 = parse_i64_val(off + 7) in let v8 = parse_i64_val(off + 8) in
  let v9 = parse_i64_val(off + 9) in let v10 = parse_i64_val(off + 10) in let v11 = parse_i64_val(off + 11) in
  let v12 = parse_i64_val(off + 12) in let v13 = parse_i64_val(off + 13) in let v14 = parse_i64_val(off + 14) in
  (bool_ok(v0) == 1 && tri_ok(v1) == 1 && cost_pair_ok(v2, v3) == 1 && v4 >= 1 && v4 <= 1000000000 &&
   cost_pair_ok(v5, v6) == 1 && v7 >= 1 && v7 <= 1000000000 && bool_ok(v8) == 1 &&
   tri_ok(v9) == 1 && tri_ok(v10) == 1 && tri_ok(v11) == 1 && tri_ok(v12) == 1 &&
   tri_ok(v13) == 1 && tri_ok(v14) == 1) ? 1 : 0;

fn umask_at(off:int) -> int =
  let v1 = parse_i64_val(off + 1) in let v2 = parse_i64_val(off + 2) in let v5 = parse_i64_val(off + 5) in
  let v9 = parse_i64_val(off + 9) in let v10 = parse_i64_val(off + 10) in let v11 = parse_i64_val(off + 11) in
  let v12 = parse_i64_val(off + 12) in let v13 = parse_i64_val(off + 13) in let v14 = parse_i64_val(off + 14) in
  (v1 != 1 ? 1 : 0) + (v2 != 1 && v2 != 3 ? 2 : 0) + (v5 != 1 && v5 != 3 ? 4 : 0) +
  (v9 != 1 ? 8 : 0) + (v10 != 1 ? 16 : 0) + (v11 != 1 ? 32 : 0) +
  (v12 != 1 ? 64 : 0) + (v13 != 1 ? 128 : 0) + (v14 != 1 ? 256 : 0);

fn fit_cls_at(off:int) -> int =
  bank_valid_at(off) == 0 ? (0 - 1) :
  (let v0 = parse_i64_val(off) in let v1 = parse_i64_val(off + 1) in let v2 = parse_i64_val(off + 2) in
   let v3 = parse_i64_val(off + 3) in let v4 = parse_i64_val(off + 4) in let v5 = parse_i64_val(off + 5) in
   let v6 = parse_i64_val(off + 6) in let v7 = parse_i64_val(off + 7) in let v8 = parse_i64_val(off + 8) in
   let v9 = parse_i64_val(off + 9) in let v10 = parse_i64_val(off + 10) in let v11 = parse_i64_val(off + 11) in
   let v12 = parse_i64_val(off + 12) in let v13 = parse_i64_val(off + 13) in let v14 = parse_i64_val(off + 14) in
   (v0 == 1 || v1 == 2 || v2 == 2 || (v2 == 3 && v3 > v4) || v5 == 2 || (v5 == 3 && v6 > v7) || v8 == 1 ? 3 :
    (v9 == 2 || v10 == 2 ? 2 :
     (v11 == 2 || v12 == 2 || v13 == 2 || v14 == 2 ? 3 :
      (umask_at(off) > 0 ? 1 : 0)))));

fn cls_delta(cls:int) -> int =
  cls == 0 ? 35 : (cls == 1 ? (0 - 60) : (cls == 2 ? (0 - 200) : (cls == 3 ? (0 - 1000) : (0 - 1))));

fn locked_bal_at(off:int) -> int =
  let v0 = parse_i64_val(off) in let v1 = parse_i64_val(off + 1) in let v2 = parse_i64_val(off + 2) in
  (bool_ok(v0) == 0 || v1 < 0 || v1 > 1000000000 || bool_ok(v2) == 0 || (v0 == 0 && v1 != 0)) ? (0 - 1) :
  ((v0 == 1 && v2 == 0 && v1 >= 1000000) ? 1 : 0);

fn app_fit_at(off:int) -> int =
  let a0 = parse_i64_val(off) in let a1 = parse_i64_val(off + 1) in let a2 = parse_i64_val(off + 2) in
  let a3 = parse_i64_val(off + 3) in let a4 = parse_i64_val(off + 4) in let a5 = parse_i64_val(off + 5) in
  (bool_ok(a0) == 0 || bool_ok(a1) == 0 || tri_ok(a2) == 0 || tri_ok(a3) == 0 ||
   tri_ok(a4) == 0 || tri_ok(a5) == 0 || bank_valid_at(off + 6) == 0) ? (0 - 1) :
  ((a0 == 0 || a1 == 0) ? 1 :
   ((a2 == 2 || a3 == 2 || a4 == 1 || a5 == 1) ? 3 :
    (let bc = fit_cls_at(off + 6) in
     bc >= 2 ? bc :
     ((a2 != 1 || a3 != 1 || a4 != 2 || a5 != 2) ? 1 : bc))));
effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (n >= 1 && parse_i64_ok(3) == 0) || (n >= 2 && parse_i64_ok(4) == 0) || (n >= 3 && parse_i64_ok(5) == 0) ||
  (n >= 4 && parse_i64_ok(6) == 0) || (n >= 5 && parse_i64_ok(7) == 0) || (n >= 6 && parse_i64_ok(8) == 0) ||
  (n >= 7 && parse_i64_ok(9) == 0) || (n >= 8 && parse_i64_ok(10) == 0) || (n >= 9 && parse_i64_ok(11) == 0) ||
  (n >= 10 && parse_i64_ok(12) == 0) || (n >= 11 && parse_i64_ok(13) == 0) || (n >= 12 && parse_i64_ok(14) == 0) ||
  (n >= 13 && parse_i64_ok(15) == 0) || (n >= 14 && parse_i64_ok(16) == 0) || (n >= 15 && parse_i64_ok(17) == 0) ||
  (n >= 16 && parse_i64_ok(18) == 0) || (n >= 17 && parse_i64_ok(19) == 0) || (n >= 18 && parse_i64_ok(20) == 0) ||
  (n >= 19 && parse_i64_ok(21) == 0) || (n >= 20 && parse_i64_ok(22) == 0) || (n >= 21 && parse_i64_ok(23) == 0)
  ? finish(put_err_parse(0), 2) :
  (eq_fit(2) == 1 ? finish(put_i64_line(1, n < 15 ? (0 - 1) : fit_cls_at(3)), 0) :
   (eq_delta(2) == 1 ? finish(put_i64_line(1, cls_delta(n < 15 ? (0 - 1) : fit_cls_at(3))), 0) :
    (eq_umask(2) == 1 ? finish(put_i64_line(1, (n < 15 || bank_valid_at(3) == 0) ? (0 - 1) : (fit_cls_at(3) >= 2 ? (0 - 2) : umask_at(3))), 0) :
     (eq_app(2) == 1 ? finish(put_i64_line(1, n < 21 ? (0 - 1) : app_fit_at(3)), 0) :
      (eq_locked(2) == 1 ? finish(put_i64_line(1, n < 3 ? (0 - 1) : locked_bal_at(3)), 0) :
       finish(put_err_mode(0), 2))))));
effect(write, exit_group)
fn finish(w:int, rc:int) -> int = sys_exit(w < (0 - 1000000) ? 99 : rc);
effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 2 && is_eval(1) == 1 ? (ac < 3 ? finish(put_err_missing(0), 2) : do_eval(ac)) :
  (ac >= 2 && is_neg(1) == 1 ? finish(put_neg(0), 0) :
   (ac >= 2 && is_json(1) == 1 ? finish(put_json(0), 0) :
    finish(put_pass(0), 0)));
