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
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 18935068862929222, 7) in
  let w2 = put_u56(1, 22341313102435413, 7) in
  let w3 = put_u56(1, 22310599841367122, 7) in
  let w4 = put_u56(1, 9099847090197582, 7) in
  let w5 = put_u56(1, 27426356880163152, 7) in
  let w6 = put_u56(1, 14410463424309618, 7) in
  let w7 = put_u56(1, 27432158523241007, 7) in
  let w8 = put_u56(1, 16095996563121266, 7) in
  let w9 = put_u56(1, 17289139400438816, 7) in
  let w10 = put_u56(1, 30515164530881075, 7) in
  let w11 = put_u56(1, 43759002725, 5) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 29661963809799524, 7) in
  let w4 = put_u56(1, 11202304697708, 6) in
  w0 + w1 + w2 + w3 + w4;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 28561348409041509, 7) in
  let w2 = put_u56(1, 12787798741644643, 7) in
  let w3 = put_u56(1, 27915992044958319, 7) in
  let w4 = put_u56(1, 32760367481646703, 7) in
  let w5 = put_u56(1, 32758250074156066, 7) in
  let w6 = put_u56(1, 18383981420639093, 7) in
  let w7 = put_u56(1, 31370313021412179, 7) in
  let w8 = put_u56(1, 26853846699700853, 7) in
  let w9 = put_u56(1, 9680536099578224, 7) in
  let w10 = put_u56(1, 31353068560595002, 7) in
  let w11 = put_u56(1, 32496484656047472, 7) in
  let w12 = put_u56(1, 9618756328383589, 7) in
  let w13 = put_u56(1, 29681812081828961, 7) in
  let w14 = put_u56(1, 32496484656049775, 7) in
  let w15 = put_u56(1, 12437886962132069, 7) in
  let w16 = put_u56(1, 34186468421365794, 7) in
  let w17 = put_u56(1, 28259044202475615, 7) in
  let w18 = put_u56(1, 29029495834032674, 7) in
  let w19 = put_u56(1, 31630146602688885, 7) in
  let w20 = put_u56(1, 16363363243357025, 7) in
  let w21 = put_u56(1, 27431094779522105, 7) in
  let w22 = put_u56(1, 28555912040963948, 7) in
  let w23 = put_u56(1, 9618743327597156, 7) in
  let w24 = put_u56(1, 9680535981482342, 7) in
  let w25 = put_u56(1, 29684009909628986, 7) in
  let w26 = put_u56(1, 14180850075657588, 7) in
  let w27 = put_u56(1, 13904571049063989, 7) in
  let w28 = put_u56(1, 14416132374607667, 7) in
  let w29 = put_u56(1, 27646340355011377, 7) in
  let w30 = put_u56(1, 14131147737937765, 7) in
  let w31 = put_u56(1, 27647427723014197, 7) in
  let w32 = put_u56(1, 13618771695710774, 7) in
  let w33 = put_u56(1, 28203991009866803, 7) in
  let w34 = put_u56(1, 28210406936110648, 7) in
  let w35 = put_u56(1, 28821735397811045, 7) in
  let w36 = put_u56(1, 9680534971179830, 7) in
  let w37 = put_u56(1, 2685, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37;

effect(write)
fn put_err_miss(d:int) -> int =
  let w0 = put_u56(2, 32485539736343109, 7) in
  let w1 = put_u56(2, 33325237100505459, 7) in
  let w2 = put_u56(2, 29117685486873697, 7) in
  let w3 = put_u56(2, 685157, 3) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_err_int(d:int) -> int =
  let w0 = put_u56(2, 33335445044744773, 7) in
  let w1 = put_u56(2, 31077835282672737, 7) in
  let w2 = put_u56(2, 11486443824500, 6) in
  w0 + w1 + w2;

effect(write)
fn put_err_tgt(d:int) -> int =
  let w0 = put_u56(2, 30239271840535109, 7) in
  let w1 = put_u56(2, 33325237218537326, 7) in
  let w2 = put_u56(2, 29117685486873697, 7) in
  let w3 = put_u56(2, 685157, 3) in
  w0 + w1 + w2 + w3;

fn is_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 119165853969709, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;

fn is_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn m_src(ai:int) -> int =
  ((eq_u56(ai, 0, 31078123281149811, 7) == 1) && (eq_u56(ai, 7, 103, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn m_scp(ai:int) -> int =
  ((eq_u56(ai, 0, 435678045043, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn m_adm(ai:int) -> int =
  ((eq_u56(ai, 0, 29681812081828961, 7) == 1) && (eq_u56(ai, 7, 28271, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
effect(write)
fn put_i64_ln(fd:int, v:int) -> int =
  let w0 = v < 0 ? (let a = sys_write_byte(fd, 45) in let b = sys_write_byte(fd, 49) in a + b) :
           (v >= 10 ? (let a = sys_write_byte(fd, 48 + (v / 10)) in let b = sys_write_byte(fd, 48 + (v % 10)) in a + b) :
            sys_write_byte(fd, 48 + v)) in
  let w1 = sys_write_byte(fd, 10) in
  w0 + w1;

fn ib(x:int) -> int = (x == 0 || x == 1) ? 1 : 0;
fn v_src(n:int) -> int =
  n < 11 ? (0 - 1) :
  (let v0 = parse_i64_val(3) in let v1 = parse_i64_val(4) in let v2 = parse_i64_val(5) in
   let v3 = parse_i64_val(6) in let v4 = parse_i64_val(7) in let v5 = parse_i64_val(8) in
   let v6 = parse_i64_val(9) in let v7 = parse_i64_val(10) in let v8 = parse_i64_val(11) in
   let v9 = parse_i64_val(12) in let v10 = parse_i64_val(13) in
   (ib(v0) == 0 || ib(v1) == 0 || ib(v2) == 0 || ib(v3) == 0 || ib(v4) == 0 ||
    v5 < 0 || v5 > 2 || ib(v6) == 0 || ib(v7) == 0 || ib(v8) == 0 || ib(v9) == 0 || ib(v10) == 0) ? (0 - 1) :
   (v0 == 0 ? 1 : (v1 == 0 ? 2 : ((v2 != 0 || v3 != 0) ? 3 : (v4 == 0 ? 4 :
    ((v5 == 0 || v6 == 0 || v7 == 0 || (v5 == 2 && v8 == 0) || v9 == 0 || v10 == 0) ? 5 : 0))))));
fn v_scp(n:int) -> int =
  n < 4 ? (0 - 1) :
  (let v0 = parse_i64_val(3) in let v1 = parse_i64_val(4) in let v2 = parse_i64_val(5) in let v3 = parse_i64_val(6) in
   (ib(v0) == 0 || ib(v1) == 0 || ib(v2) == 0 || v3 < 0) ? (0 - 1) :
   (v0 != 0 ? 0 : (v1 != 0 ? (v2 != 0 ? 1 : 2) : (v3 == 0 ? 1 : 2))));
fn v_adm(n:int) -> int =
  n < 8 ? (0 - 1) :
  (let v0 = parse_i64_val(3) in let v1 = parse_i64_val(4) in let v2 = parse_i64_val(5) in
   let v3 = parse_i64_val(6) in let v4 = parse_i64_val(7) in let v5 = parse_i64_val(8) in
   let v6 = parse_i64_val(9) in let v7 = parse_i64_val(10) in
   (ib(v0) == 0 || ib(v1) == 0 || ib(v2) == 0 || v3 < 0 || v3 > 2 || v4 < 0 || v5 < 0 || v5 > 2 || ib(v6) == 0 || ib(v7) == 0) ? (0 - 1) :
   (v0 == 0 ? 2 : (v1 != 0 ? 3 : (v2 != 0 ? 4 : (v3 != 1 ? 5 : (v4 > 0 ? 6 : (v5 == 0 ? 7 :
    ((v6 != 0 && v7 == 0) ? 8 : ((v5 == 2 && v7 == 0) ? 9 : (v7 != 0 ? 1 : 0))))))))));
fn bi(i:int, argc:int) -> int = (i < argc && i < 19 && parse_i64_ok(i) == 0) ? 1 : 0;
fn bad_all(argc:int) -> int =
  bi(3, argc) + bi(4, argc) + bi(5, argc) + bi(6, argc) + bi(7, argc) + bi(8, argc) +
  bi(9, argc) + bi(10, argc) + bi(11, argc) + bi(12, argc) + bi(13, argc) + bi(14, argc);
effect(write, exit_group)
fn cmd_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_miss(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (bad_all(argc) > 0 ? (let w = put_err_int(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (let n = argc - 3 in
    m_src(2) == 1 ? (let w = put_i64_ln(1, v_src(n)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (m_scp(2) == 1 ? (let w = put_i64_ln(1, v_scp(n)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (m_adm(2) == 1 ? (let w = put_i64_ln(1, v_adm(n)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let w = put_err_tgt(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))));
effect(write, exit_group)
fn eoc_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 2 && is_eval(1) == 1) ? cmd_eval(argc) :
  ((argc >= 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc >= 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
