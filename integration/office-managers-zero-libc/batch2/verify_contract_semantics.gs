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
  ((eq_u56(ai, 0, 1684956531, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 435745158513, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 1953720676, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_3(ai:int) -> int =
  ((eq_u56(ai, 0, 465558725996, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 23730000383400262, 7) in
  let w2 = put_u56(1, 19513442293727570, 7) in
  let w3 = put_u56(1, 23436405293072717, 7) in
  let w4 = put_u56(1, 31560739642757152, 7) in
  let w5 = put_u56(1, 14704290642358881, 7) in
  let w6 = put_u56(1, 33045960337927991, 7) in
  let w7 = put_u56(1, 14127888834261601, 7) in
  let w8 = put_u56(1, 32773641845485871, 7) in
  let w9 = put_u56(1, 28745877702929505, 7) in
  let w10 = put_u56(1, 13578300289739105, 7) in
  let w11 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31084719004852837, 7) in
  let w2 = put_u56(1, 32419600228512372, 7) in
  let w3 = put_u56(1, 27981971483356517, 7) in
  let w4 = put_u56(1, 27431110584312435, 7) in
  let w5 = put_u56(1, 22555631218292084, 7) in
  let w6 = put_u56(1, 30436870434542401, 7) in
  let w7 = put_u56(1, 27426627883726437, 7) in
  let w8 = put_u56(1, 13856193246491507, 7) in
  let w9 = put_u56(1, 32777993787157557, 7) in
  let w10 = put_u56(1, 28259044202475615, 7) in
  let w11 = put_u56(1, 31844245550742050, 7) in
  let w12 = put_u56(1, 27426627767267189, 7) in
  let w13 = put_u56(1, 13856193246491507, 7) in
  let w14 = put_u56(1, 28268879673437232, 7) in
  let w15 = put_u56(1, 28259044202475615, 7) in
  let w16 = put_u56(1, 31562770607585826, 7) in
  let w17 = put_u56(1, 31630172640342625, 7) in
  let w18 = put_u56(1, 16363363243357025, 7) in
  let w19 = put_u56(1, 27432158556337972, 7) in
  let w20 = put_u56(1, 32476757587354738, 7) in
  let w21 = put_u56(1, 14127874590401907, 7) in
  let w22 = put_u56(1, 30506450198733356, 7) in
  let w23 = put_u56(1, 28259044202475615, 7) in
  let w24 = put_u56(1, 28748020958181922, 7) in
  let w25 = put_u56(1, 16363363242895713, 7) in
  let w26 = put_u56(1, 32767050462145584, 7) in
  let w27 = put_u56(1, 14973567711272805, 7) in
  let w28 = put_u56(1, 14747977670861366, 7) in
  let w29 = put_u56(1, 15541809010259811, 7) in
  let w30 = put_u56(1, 27362873201472869, 7) in
  let w31 = put_u56(1, 15590195325973298, 7) in
  let w32 = put_u56(1, 14694312339648612, 7) in
  let w33 = put_u56(1, 15538724367511651, 7) in
  let w34 = put_u56(1, 13845296142443827, 7) in
  let w35 = put_u56(1, 15587988481532216, 7) in
  let w36 = put_u56(1, 14973382218363960, 7) in
  let w37 = put_u56(1, 35222181511520818, 7) in
  let w38 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38;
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
fn b_ok(v:int) -> int = v == 0 || v == 1 ? 1 : 0;
fn max2(a:int, b:int) -> int = a >= b ? a : b;

fn cs_level_at(off:int) -> int =
  let inc = parse_i64_val(off + 0) in let ex = parse_i64_val(off + 1) in
  let ec = parse_i64_val(off + 2) in let cm = parse_i64_val(off + 3) in
  let pr = parse_i64_val(off + 4) in let tg = parse_i64_val(off + 5) in
  let ak = parse_i64_val(off + 6) in let bm = parse_i64_val(off + 7) in
  let cok = parse_i64_val(off + 8) in let tok = parse_i64_val(off + 9) in
  let uok = parse_i64_val(off + 10) in let no_emb = parse_i64_val(off + 11) in
  let sc_ok = parse_i64_val(off + 12) in let fin_ok = parse_i64_val(off + 13) in
  b_ok(inc) == 0 || b_ok(bm) == 0 || b_ok(cok) == 0 || b_ok(tok) == 0 ||
  b_ok(uok) == 0 || b_ok(no_emb) == 0 || b_ok(sc_ok) == 0 || b_ok(fin_ok) == 0 ? (0 - 1) :
  ((inc == 1 && ex > 0 && ec > 0 && ec < ex ? 1 : 0) |
   (ec > 0 && cm > 0 && cm < ec ? 2 : 0) |
   (ec > 0 && cm > 0 && pr > 0 && pr < max2(ec, cm) ? 4 : 0) |
   (pr > 0 && tg > 0 && tg < pr ? 8 : 0) |
   (tg > 0 && ak > 0 && ak < tg ? 16 : 0) |
   (bm == 0 ? 32 : 0) |
   (cok == 0 ? 64 : 0) |
   (tok == 0 ? 128 : 0) |
   (uok == 0 ? 256 : 0) |
   (no_emb == 0 ? 512 : 0) |
   (sc_ok == 0 ? 1024 : 0) |
   (fin_ok == 0 ? 2048 : 0) |
   ((inc == 1 && ex <= 0) || ec <= 0 || cm <= 0 || pr <= 0 || tg <= 0 || ak <= 0 ? 4096 : 0));

fn cs_dist_at(off:int) -> int =
  let p10 = parse_i64_val(off + 0) in let p50 = parse_i64_val(off + 1) in
  let p75 = parse_i64_val(off + 2) in let p90 = parse_i64_val(off + 3) in
  let p95 = parse_i64_val(off + 4) in let low = parse_i64_val(off + 5) in
  let high = parse_i64_val(off + 6) in
  let f10 = p50 > 0 ? p50 : (p75 > 0 ? p75 : (p90 > 0 ? p90 : p95)) in
  let f50 = p75 > 0 ? p75 : (p90 > 0 ? p90 : p95) in
  let f75 = p90 > 0 ? p90 : p95 in
  ((p10 < 0 || p50 < 0 || p75 < 0 || p90 < 0 || p95 < 0 || low < 0 || high < 0 ? 32 : 0) |
   (p10 > 0 && f10 > 0 && f10 < p10 ? 1 : 0) |
   (p50 > 0 && f50 > 0 && f50 < p50 ? 2 : 0) |
   (p75 > 0 && f75 > 0 && f75 < p75 ? 4 : 0) |
   (p90 > 0 && p95 > 0 && p95 < p90 ? 8 : 0) |
   (low > 0 && high > 0 && low > high ? 16 : 0));

fn cs_quote_at(off:int) -> int =
  let lm = parse_i64_val(off + 0) in let cl = parse_i64_val(off + 1) in
  let pr = parse_i64_val(off + 2) in let bm = parse_i64_val(off + 3) in
  let cok = parse_i64_val(off + 4) in let tok = parse_i64_val(off + 5) in
  let uok = parse_i64_val(off + 6) in let no_emb = parse_i64_val(off + 7) in
  let qcls = parse_i64_val(off + 8) in let act = parse_i64_val(off + 9) in
  let vu = parse_i64_val(off + 10) in
  lm < 0 || b_ok(bm) == 0 || b_ok(cok) == 0 || b_ok(tok) == 0 ||
  b_ok(uok) == 0 || b_ok(no_emb) == 0 || qcls < 0 || qcls > 2 ||
  act < 0 || act > 2 || vu < 0 ? (0 - 1) :
  ((lm != 0 ? 1 : 0) |
   (cl <= 0 ? 2 : 0) |
   (bm == 0 || cok == 0 || tok == 0 || uok == 0 || no_emb == 0 ? 4 : 0) |
   (cl > 0 && pr > 0 && cl < pr ? 8 : 0) |
   (qcls == 2 && act != 1 ? 16 : 0) |
   (act == 1 && qcls != 1 && qcls != 2 ? 32 : 0) |
   (vu <= 0 ? 64 : 0) |
   (cok == 0 || tok == 0 || uok == 0 || no_emb == 0 ? 128 : 0));

fn cs_send_at(off:int) -> int =
  let imm = parse_i64_val(off + 0) in let fp_ok = parse_i64_val(off + 1) in
  let ev_ok = parse_i64_val(off + 2) in let ver_ok = parse_i64_val(off + 3) in
  let gmask = parse_i64_val(off + 4) in let dg_ok = parse_i64_val(off + 5) in
  let ids_ok = parse_i64_val(off + 6) in let act_ok = parse_i64_val(off + 7) in
  let cr = parse_i64_val(off + 8) in let sv = parse_i64_val(off + 9) in
  let qv = parse_i64_val(off + 10) in let now = parse_i64_val(off + 11) in
  b_ok(imm) == 0 || b_ok(fp_ok) == 0 || b_ok(ev_ok) == 0 || b_ok(ver_ok) == 0 ||
  gmask < 0 || gmask > 15 || b_ok(dg_ok) == 0 || b_ok(ids_ok) == 0 ||
  b_ok(act_ok) == 0 || cr < 0 || sv < 0 || qv < 0 || now < 0 ? (0 - 1) :
  ((imm == 0 ? 1 : 0) |
   (fp_ok == 0 ? 2 : 0) |
   (ev_ok == 0 ? 4 : 0) |
   (ver_ok == 0 ? 8 : 0) |
   (gmask != 15 ? 16 : 0) |
   (dg_ok == 0 ? 32 : 0) |
   (ids_ok == 0 ? 64 : 0) |
   (act_ok == 0 ? 128 : 0) |
   (cr <= 0 || sv <= 0 || sv <= cr ? 256 : 0) |
   (qv <= 0 || qv <= now ? 512 : 0) |
   (sv <= 0 || sv <= now ? 1024 : 0) |
   (qv > 0 && sv > 0 && qv > sv ? 2048 : 0));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_missing(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (eq_m_3(2) == 1 ? (let v = argc < 17 ? (0 - 1) : cs_level_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_2(2) == 1 ? (let v = argc < 10 ? (0 - 1) : cs_dist_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = argc < 14 ? (0 - 1) : cs_quote_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = argc < 15 ? (0 - 1) : cs_send_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
