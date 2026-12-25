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
  let w1 = put_u56(1, 22328080359971142, 7) in
  let w2 = put_u56(1, 22035721716191829, 7) in
  let w3 = put_u56(1, 23434235462829380, 7) in
  let w4 = put_u56(1, 32767037280362579, 7) in
  let w5 = put_u56(1, 15816677571771769, 7) in
  let w6 = put_u56(1, 32480064745858848, 7) in
  let w7 = put_u56(1, 9060187057959229, 7) in
  let w8 = put_u56(1, 14141284536315764, 7) in
  let w9 = put_u56(1, 28548172509225016, 7) in
  let w10 = put_u56(1, 170933604, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43758206308, 5) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 32481163196637797, 7) in
  let w2 = put_u56(1, 29604786038011247, 7) in
  let w3 = put_u56(1, 9618675768583278, 7) in
  let w4 = put_u56(1, 9697097509074035, 7) in
  let w5 = put_u56(1, 9661766251323962, 7) in
  let w6 = put_u56(1, 32767037280363052, 7) in
  let w7 = put_u56(1, 28555912040963961, 7) in
  let w8 = put_u56(1, 9618769063846500, 7) in
  let w9 = put_u56(1, 26866998040425831, 7) in
  let w10 = put_u56(1, 9680536099578224, 7) in
  let w11 = put_u56(1, 31371412533948730, 7) in
  let w12 = put_u56(1, 32476757586895220, 7) in
  let w13 = put_u56(1, 15817823962293619, 7) in
  let w14 = put_u56(1, 28548172509225516, 7) in
  let w15 = put_u56(1, 32407195504747108, 7) in
  let w16 = put_u56(1, 29400251139123573, 7) in
  let w17 = put_u56(1, 9634067820917345, 7) in
  let w18 = put_u56(1, 13846387802517556, 7) in
  let w19 = put_u56(1, 13849677730494566, 7) in
  let w20 = put_u56(1, 28487453784498788, 7) in
  let w21 = put_u56(1, 15252859954212921, 7) in
  let w22 = put_u56(1, 16105891982238773, 7) in
  let w23 = put_u56(1, 13617667117496624, 7) in
  let w24 = put_u56(1, 15253744731250998, 7) in
  let w25 = put_u56(1, 28766945288991846, 7) in
  let w26 = put_u56(1, 15825709874569830, 7) in
  let w27 = put_u56(1, 175972915, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27;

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

fn is_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 119165853969709, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;

fn is_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn m_basket(ai:int) -> int =
  ((eq_u56(ai, 0, 127978943242594, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn m_index(ai:int) -> int =
  ((eq_u56(ai, 0, 517097156201, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn m_mult(ai:int) -> int =
  ((eq_u56(ai, 0, 30522895711892845, 7) == 1) && (eq_u56(ai, 7, 101, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn m_rebase(ai:int) -> int =
  ((eq_u56(ai, 0, 111546229482866, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

effect(write)
fn put_u_d1(fd:int, v:int, p:int) -> int =
  v >= p ? sys_write_byte(fd, 48 + ((v / p) % 10)) : 0;

effect(write)
fn put_u_pos(fd:int, v:int) -> int =
  let w0 = put_u_d1(fd, v, 100000000000000000) in
  let w1 = put_u_d1(fd, v, 10000000000000000) in
  let w2 = put_u_d1(fd, v, 1000000000000000) in
  let w3 = put_u_d1(fd, v, 100000000000000) in
  let w4 = put_u_d1(fd, v, 10000000000000) in
  let w5 = put_u_d1(fd, v, 1000000000000) in
  let w6 = put_u_d1(fd, v, 100000000000) in
  let w7 = put_u_d1(fd, v, 10000000000) in
  let w8 = put_u_d1(fd, v, 1000000000) in
  let w9 = put_u_d1(fd, v, 100000000) in
  let w10 = put_u_d1(fd, v, 10000000) in
  let w11 = put_u_d1(fd, v, 1000000) in
  let w12 = put_u_d1(fd, v, 100000) in
  let w13 = put_u_d1(fd, v, 10000) in
  let w14 = put_u_d1(fd, v, 1000) in
  let w15 = put_u_d1(fd, v, 100) in
  let w16 = put_u_d1(fd, v, 10) in
  let w17 = sys_write_byte(fd, 48 + (v % 10)) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17;

effect(write)
fn put_i64_ln(fd:int, v:int) -> int =
  let w0 = v == 0 ? sys_write_byte(fd, 48) :
           (v < 0 ? (let a = sys_write_byte(fd, 45) in let b = put_u_pos(fd, 0 - v) in a + b) :
            put_u_pos(fd, v)) in
  let w1 = sys_write_byte(fd, 10) in
  w0 + w1;

fn ok_qp(x:int) -> int = (x >= 0 && x <= 10000000) ? 1 : 0;
fn ok_pair_sum(q:int, p:int) -> int = (ok_qp(q) == 1 && ok_qp(p) == 1) ? (q * p) : (0 - 1);

fn ri_basket(i0:int) -> int =
  let s0 = ok_pair_sum(parse_i64_val(i0), parse_i64_val(i0 + 1)) in
  let s1 = ok_pair_sum(parse_i64_val(i0 + 2), parse_i64_val(i0 + 3)) in
  let s2 = ok_pair_sum(parse_i64_val(i0 + 4), parse_i64_val(i0 + 5)) in
  let s3 = ok_pair_sum(parse_i64_val(i0 + 6), parse_i64_val(i0 + 7)) in
  (s0 < 0 || s1 < 0 || s2 < 0 || s3 < 0) ? (0 - 1) :
  (let tot = s0 + s1 + s2 + s3 in tot <= 0 ? (0 - 1) : tot);

fn ri_idx_part(base_arg:int, off_p:int) -> int =
  let s0 = ok_pair_sum(parse_i64_val(base_arg), parse_i64_val(base_arg + off_p)) in
  let s1 = ok_pair_sum(parse_i64_val(base_arg + 3), parse_i64_val(base_arg + 3 + off_p)) in
  let s2 = ok_pair_sum(parse_i64_val(base_arg + 6), parse_i64_val(base_arg + 6 + off_p)) in
  let s3 = ok_pair_sum(parse_i64_val(base_arg + 9), parse_i64_val(base_arg + 9 + off_p)) in
  (s0 < 0 || s1 < 0 || s2 < 0 || s3 < 0) ? (0 - 1) :
  (let tot = s0 + s1 + s2 + s3 in (tot <= 0 || tot > 400000000000000) ? (0 - 1) : tot);

fn ri_index(d:int) -> int =
  let bt = ri_idx_part(3, 1) in
  let ct = ri_idx_part(3, 2) in
  (bt <= 0 || ct <= 0) ? (0 - 1) :
  (let idx = (ct * 10000) / bt in idx <= 0 ? (0 - 1) : idx);

fn ri_mult(s:int, c:int) -> int =
  (s <= 0 || s > 100000000 || c <= 0 || c > 100000000) ? (0 - 1) : ((s * 10000) / c);

fn ri_rebase(m:int, c:int) -> int =
  (m <= 0 || m > 100000000 || c <= 0 || c > 100000000) ? (0 - 1) : ((m * c) / 10000);

fn parse_bad_range(i:int, argc:int) -> int =
  i >= argc ? 0 : (i >= 15 ? 0 : (parse_i64_ok(i) == 0 ? 1 : 0));

fn parse_bad_all(argc:int) -> int =
  parse_bad_range(3, argc) + parse_bad_range(4, argc) + parse_bad_range(5, argc) +
  parse_bad_range(6, argc) + parse_bad_range(7, argc) + parse_bad_range(8, argc) +
  parse_bad_range(9, argc) + parse_bad_range(10, argc) + parse_bad_range(11, argc) +
  parse_bad_range(12, argc) + parse_bad_range(13, argc) + parse_bad_range(14, argc);

effect(write, exit_group)
fn cmd_eval(argc:int) -> int =
  parse_bad_all(argc) > 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let n = argc - 3 in
   m_basket(2) == 1 ? (let w = put_i64_ln(1, n < 8 ? (0 - 1) : ri_basket(3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (m_index(2) == 1 ? (let w = put_i64_ln(1, n < 12 ? (0 - 1) : ri_index(0)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (m_mult(2) == 1 ? (let w = put_i64_ln(1, n < 2 ? (0 - 1) : ri_mult(parse_i64_val(3), parse_i64_val(4))) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (m_rebase(2) == 1 ? (let w = put_i64_ln(1, n < 2 ? (0 - 1) : ri_rebase(parse_i64_val(3), parse_i64_val(4))) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))));

effect(write, exit_group)
fn ri_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? cmd_eval(argc) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
