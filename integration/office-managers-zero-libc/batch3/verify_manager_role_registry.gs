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
  ((eq_u56(ai, 0, 133467877437296, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 499984397665, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 474315907427, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 18381915864127814, 7) in
  let w2 = put_u56(1, 21479313435149639, 7) in
  let w3 = put_u56(1, 23442993521516357, 7) in
  let w4 = put_u56(1, 23434235462898260, 7) in
  let w5 = put_u56(1, 32767037280362579, 7) in
  let w6 = put_u56(1, 14692976621206905, 7) in
  let w7 = put_u56(1, 32480064745858848, 7) in
  let w8 = put_u56(1, 9062386081345853, 7) in
  let w9 = put_u56(1, 14704234489737076, 7) in
  let w10 = put_u56(1, 28548172509225014, 7) in
  let w11 = put_u56(1, 170933604, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31069368791736933, 7) in
  let w2 = put_u56(1, 31369261933225825, 7) in
  let w3 = put_u56(1, 29668557959554412, 7) in
  let w4 = put_u56(1, 9618675786216563, 7) in
  let w5 = put_u56(1, 9697097509074035, 7) in
  let w6 = put_u56(1, 9661766251323962, 7) in
  let w7 = put_u56(1, 31084767309144620, 7) in
  let w8 = put_u56(1, 28259044202475615, 7) in
  let w9 = put_u56(1, 27340645990480418, 7) in
  let w10 = put_u56(1, 27426628018201717, 7) in
  let w11 = put_u56(1, 13856193246491507, 7) in
  let w12 = put_u56(1, 29674098433076273, 7) in
  let w13 = put_u56(1, 32496484656052579, 7) in
  let w14 = put_u56(1, 9618773508252773, 7) in
  let w15 = put_u56(1, 26873663679783280, 7) in
  let w16 = put_u56(1, 9680536099578224, 7) in
  let w17 = put_u56(1, 33045968743314234, 7) in
  let w18 = put_u56(1, 27426628001100385, 7) in
  let w19 = put_u56(1, 13856193246491507, 7) in
  let w20 = put_u56(1, 27431094779522098, 7) in
  let w21 = put_u56(1, 28555912040963948, 7) in
  let w22 = put_u56(1, 9618760524243556, 7) in
  let w23 = put_u56(1, 9680535981482342, 7) in
  let w24 = put_u56(1, 29684009909628986, 7) in
  let w25 = put_u56(1, 14180850075657588, 7) in
  let w26 = put_u56(1, 15537345816311349, 7) in
  let w27 = put_u56(1, 15589092307841587, 7) in
  let w28 = put_u56(1, 28201602199468343, 7) in
  let w29 = put_u56(1, 27362684239818854, 7) in
  let w30 = put_u56(1, 13620983603999077, 7) in
  let w31 = put_u56(1, 15589100830941747, 7) in
  let w32 = put_u56(1, 14130039539065140, 7) in
  let w33 = put_u56(1, 15255935100739938, 7) in
  let w34 = put_u56(1, 14413920536322615, 7) in
  let w35 = put_u56(1, 9627758564357425, 7) in
  let w36 = put_u56(1, 2685, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 27415361208008036, 7) in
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
fn resolve_role_code(c:int) -> int =
  c >= 1 && c <= 11 ? c :
  (c == 101 || c == 301 ? 6 :
   (c >= 201 && c <= 211 ? (c - 200) : (0 - 1)));

fn mrr_canonical_at(off:int) -> int =
  let c = parse_i64_val(off + 0) in
  let rv = parse_i64_val(off + 1) in
  let ro = parse_i64_val(off + 2) in
  rv < 2 || rv > 100 || ro != 1 ? (0 - 1) : resolve_role_code(c);

fn mrr_audit_at(off:int) -> int =
  let rv = parse_i64_val(off + 0) in
  let b1 = parse_i64_val(off + 1) in
  let b2 = parse_i64_val(off + 2) in
  let b3 = parse_i64_val(off + 3) in
  let b4 = parse_i64_val(off + 4) in
  let b5 = parse_i64_val(off + 5) in
  let b6 = parse_i64_val(off + 6) in
  let b7 = parse_i64_val(off + 7) in
  let b8 = parse_i64_val(off + 8) in
  let b9 = parse_i64_val(off + 9) in
  let rc = parse_i64_val(off + 10) in
  let wc = parse_i64_val(off + 11) in
  rv < 0 || rv > 100 || rc < 1 || rc > 64 || wc < 0 || wc > rc + 16 ? (0 - 1) :
  ((rv < 2 ? 1 : 0) |
   (b1 == 0 ? 2 : 0) |
   (b2 == 0 ? 4 : 0) |
   (b3 == 0 ? 8 : 0) |
   (b4 == 0 ? 16 : 0) |
   (b5 == 0 ? 32 : 0) |
   (b6 == 0 ? 64 : 0) |
   (b7 == 0 ? 128 : 0) |
   (b8 == 0 ? 256 : 0) |
   (b9 == 0 ? 512 : 0));

fn mrr_compile_policy_at(off:int) -> int =
  let is_obj = parse_i64_val(off + 0) in
  let has_r = parse_i64_val(off + 1) in
  let lp = parse_i64_val(off + 2) in
  let lm = parse_i64_val(off + 3) in
  let rv = parse_i64_val(off + 4) in
  let st_ws = parse_i64_val(off + 5) in
  let ex_ws = parse_i64_val(off + 6) in
  let ws_pfx = parse_i64_val(off + 7) in
  let col_free = parse_i64_val(off + 8) in
  let raw_ver = parse_i64_val(off + 9) in
  lp < 0 || lp > 15 || lm < 0 || lm > 15 || rv < 0 || rv > 100 ||
  st_ws < 0 || st_ws > 32 || ex_ws < 0 || ex_ws > 32 || raw_ver < 0 || raw_ver > 100 ? (0 - 1) :
  (is_obj == 0 ? (0 - 2) :
   (has_r == 0 ? (0 - 3) :
    (lp != 15 ? (0 - 4) :
     (lm != 15 ? (0 - 5) :
      (rv < 2 ? (0 - 6) :
       (ws_pfx == 0 ? (0 - 7) :
        (col_free == 0 ? (0 - 8) : ((st_ws + ex_ws) * 4))))))));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_missing(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (eq_m_2(2) == 1 ? (let v = argc < 6 ? (0 - 1) : mrr_canonical_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = argc < 15 ? (0 - 1) : mrr_audit_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = argc < 13 ? (0 - 1) : mrr_compile_policy_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
