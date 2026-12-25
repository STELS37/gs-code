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
  ((eq_u56(ai, 0, 7368035, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 7632997, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 119182715674979, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_m_3(ai:int) -> int =
  ((eq_u56(ai, 0, 1836213620, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_4(ai:int) -> int =
  ((eq_u56(ai, 0, 28259009575218274, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
fn eq_m_5(ai:int) -> int =
  ((eq_u56(ai, 0, 1952670561, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_6(ai:int) -> int =
  ((eq_u56(ai, 0, 7367031, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn eq_m_7(ai:int) -> int =
  ((eq_u56(ai, 0, 1869181552, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 18381915864127814, 7) in
  let w2 = put_u56(1, 23434180684825927, 7) in
  let w3 = put_u56(1, 18939415536623429, 7) in
  let w4 = put_u56(1, 9098816297902169, 7) in
  let w5 = put_u56(1, 17303514471620976, 7) in
  let w6 = put_u56(1, 29027352712263991, 7) in
  let w7 = put_u56(1, 13859839674573173, 7) in
  let w8 = put_u56(1, 31371404095074101, 7) in
  let w9 = put_u56(1, 9064619703034228, 7) in
  let w10 = put_u56(1, 17280360352670054, 7) in
  let w11 = put_u56(1, 2608, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31069368791736933, 7) in
  let w2 = put_u56(1, 27412119584860001, 7) in
  let w3 = put_u56(1, 29674098433811827, 7) in
  let w4 = put_u56(1, 32777687904975203, 7) in
  let w5 = put_u56(1, 9634068848538721, 7) in
  let w6 = put_u56(1, 9618675146637648, 7) in
  let w7 = put_u56(1, 26873663679783280, 7) in
  let w8 = put_u56(1, 9680536099578224, 7) in
  let w9 = put_u56(1, 33045968743642938, 7) in
  let w10 = put_u56(1, 27426628001100385, 7) in
  let w11 = put_u56(1, 13856193246491507, 7) in
  let w12 = put_u56(1, 27431094779522101, 7) in
  let w13 = put_u56(1, 28555912040963948, 7) in
  let w14 = put_u56(1, 9618752018195044, 7) in
  let w15 = put_u56(1, 9680535981482342, 7) in
  let w16 = put_u56(1, 29684009909628986, 7) in
  let w17 = put_u56(1, 14180850075657588, 7) in
  let w18 = put_u56(1, 27360394349786677, 7) in
  let w19 = put_u56(1, 14130241402712119, 7) in
  let w20 = put_u56(1, 13899150734471526, 7) in
  let w21 = put_u56(1, 14128063935033445, 7) in
  let w22 = put_u56(1, 27360488776348771, 7) in
  let w23 = put_u56(1, 14180635039118177, 7) in
  let w24 = put_u56(1, 28485272743524705, 7) in
  let w25 = put_u56(1, 15590196044444722, 7) in
  let w26 = put_u56(1, 15542911994782001, 7) in
  let w27 = put_u56(1, 9682716834673206, 7) in
  let w28 = put_u56(1, 2685, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43842092388, 5) in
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
   (argc <= 18 || parse_i64_ok(18) == 1)) ? 1 : 0;
fn b_ok(v:int) -> int = v == 0 || v == 1 ? 1 : 0;
fn st_ok(v:int) -> int = v >= 0 && v <= 8 ? 1 : 0;
fn ct_ok(v:int) -> int = v >= 0 && v <= 5 ? 1 : 0;
fn sc_ok(v:int) -> int = v >= (0 - 10000) && v <= 10000 ? 1 : 0;
fn wip_ok(v:int) -> int = v >= (0 - 1000) && v <= 1000 ? 1 : 0;
fn ep_ok(v:int) -> int = v >= 0 && v <= 4000000000 ? 1 : 0;
fn is_acct_raw(ct:int, sc:int, ps:int) -> int = (ct == 1 || ct == 2 || (ct == 3 && sc == 1 && ps == 1)) ? 1 : 0;

fn mcm_prio(s:int) -> int =
  sc_ok(s) == 0 ? (0 - 1) : (s == 0 ? 1 : (s >= 300 ? 3 : (s >= 200 ? 2 : (s < 100 ? 0 : 1))));

fn mcm_wip(lim:int) -> int =
  wip_ok(lim) == 0 ? (0 - 1) : (lim >= 1 && lim <= 10 ? lim : 3);

fn mcm_acct(ct:int, sc:int, ps:int) -> int =
  ct_ok(ct) == 0 || b_ok(sc) == 0 || b_ok(ps) == 0 ? (0 - 1) : is_acct_raw(ct, sc, ps);

fn mcm_blocked(st:int, ct:int, sc:int, ps:int) -> int =
  st_ok(st) == 0 || ct_ok(ct) == 0 || b_ok(sc) == 0 || b_ok(ps) == 0 ? (0 - 1) :
  ((st == 1 || (st >= 2 && st <= 6) || is_acct_raw(ct, sc, ps) == 1) ? 1 : 0);

fn mcm_term(st:int, he:int, hr:int) -> int =
  st_ok(st) == 0 || b_ok(he) == 0 || b_ok(hr) == 0 ? (0 - 1) :
  (st < 2 || st > 8 ? 0 : (st == 2 || st == 4 || st == 7 ? (he == 1 ? 1 : 0) : ((he == 1 || hr == 1) ? 1 : 0)));

fn mcm_cancel(st:int, hp:int) -> int =
  st_ok(st) == 0 || b_ok(hp) == 0 ? (0 - 1) : ((st == 3 && hp == 1) ? 1 : 0);

fn mcm_ext_at(off:int) -> int =
  let v0 = parse_i64_val(off + 0) in let v1 = parse_i64_val(off + 1) in
  let v2 = parse_i64_val(off + 2) in let v3 = parse_i64_val(off + 3) in
  let v4 = parse_i64_val(off + 4) in let v5 = parse_i64_val(off + 5) in
  let v6 = parse_i64_val(off + 6) in let v7 = parse_i64_val(off + 7) in
  b_ok(v0) == 0 || b_ok(v1) == 0 || b_ok(v2) == 0 || b_ok(v3) == 0 ||
  b_ok(v4) == 0 || b_ok(v5) == 0 || b_ok(v6) == 0 || b_ok(v7) == 0 ? (0 - 1) :
  (v0 == 1 ? 5 : (v1 == 1 ? 4 : (v2 == 0 && v3 == 1 ? 3 :
   (v4 == 1 && v2 == 0 && v5 == 1 ? 3 : (v4 == 1 && v2 == 0 && v6 == 1 ? 2 :
    (v4 == 1 && v2 == 0 && v7 == 1 ? 1 : 0))))));

fn mcm_cmp_at(off:int) -> int =
  let v0 = parse_i64_val(off + 0) in let v1 = parse_i64_val(off + 1) in
  let v2 = parse_i64_val(off + 2) in let v3 = parse_i64_val(off + 3) in
  let v4 = parse_i64_val(off + 4) in let v5 = parse_i64_val(off + 5) in
  let v6 = parse_i64_val(off + 6) in let v7 = parse_i64_val(off + 7) in
  b_ok(v0) == 0 || sc_ok(v1) == 0 || ep_ok(v2) == 0 || v3 < 0 ||
  b_ok(v4) == 0 || sc_ok(v5) == 0 || ep_ok(v6) == 0 || v7 < 0 ? (0 - 2) :
  (v0 > v4 ? (0 - 1) : (v0 < v4 ? 1 :
   (v1 > v5 ? (0 - 1) : (v1 < v5 ? 1 :
    (v2 < v6 ? (0 - 1) : (v2 > v6 ? 1 :
     (v3 < v7 ? (0 - 1) : (v3 > v7 ? 1 : 0))))))));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (eq_m_7(2) == 1 ? (let v = argc < 4 ? (0 - 1) : mcm_prio(parse_i64_val(3)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_6(2) == 1 ? (let v = argc < 4 ? (0 - 1) : mcm_wip(parse_i64_val(3)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_5(2) == 1 ? (let v = argc < 6 ? (0 - 1) : mcm_acct(parse_i64_val(3), parse_i64_val(4), parse_i64_val(5)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_4(2) == 1 ? (let v = argc < 7 ? (0 - 1) : mcm_blocked(parse_i64_val(3), parse_i64_val(4), parse_i64_val(5), parse_i64_val(6)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_3(2) == 1 ? (let v = argc < 6 ? (0 - 1) : mcm_term(parse_i64_val(3), parse_i64_val(4), parse_i64_val(5)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_2(2) == 1 ? (let v = argc < 5 ? (0 - 1) : mcm_cancel(parse_i64_val(3), parse_i64_val(4)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = argc < 11 ? (0 - 1) : mcm_ext_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = argc < 11 ? (0 - 2) : mcm_cmp_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
