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
  let w1 = put_u56(1, 18950397584431430, 7) in
  let w2 = put_u56(1, 26826225227092821, 7) in
  let w3 = put_u56(1, 22324893274885970, 7) in
  let w4 = put_u56(1, 18383973352950092, 7) in
  let w5 = put_u56(1, 29680635373179731, 7) in
  let w6 = put_u56(1, 13844170774772084, 7) in
  let w7 = put_u56(1, 28273260578152499, 7) in
  let w8 = put_u56(1, 32686527275941235, 7) in
  let w9 = put_u56(1, 14128988228252783, 7) in
  let w10 = put_u56(1, 28259013969929760, 7) in
  let w11 = put_u56(1, 667709, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 171523428, 4) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 32485501113606757, 7) in
  let w2 = put_u56(1, 31084746137367907, 7) in
  let w3 = put_u56(1, 31575111025783341, 7) in
  let w4 = put_u56(1, 12422803729509487, 7) in
  let w5 = put_u56(1, 32498765033403170, 7) in
  let w6 = put_u56(1, 23453963049384482, 7) in
  let w7 = put_u56(1, 29680635373300770, 7) in
  let w8 = put_u56(1, 32496484656052596, 7) in
  let w9 = put_u56(1, 12441185497015397, 7) in
  let w10 = put_u56(1, 32480064745858850, 7) in
  let w11 = put_u56(1, 28259044202475615, 7) in
  let w12 = put_u56(1, 31371412534540834, 7) in
  let w13 = put_u56(1, 32476757586895220, 7) in
  let w14 = put_u56(1, 14128974102029683, 7) in
  let w15 = put_u56(1, 28548172509225516, 7) in
  let w16 = put_u56(1, 32407195504747108, 7) in
  let w17 = put_u56(1, 29400251139123573, 7) in
  let w18 = put_u56(1, 9634067820917345, 7) in
  let w19 = put_u56(1, 15257061271168355, 7) in
  let w20 = put_u56(1, 14132269399040565, 7) in
  let w21 = put_u56(1, 14698487114905445, 7) in
  let w22 = put_u56(1, 27361558270327096, 7) in
  let w23 = put_u56(1, 15869459166410292, 7) in
  let w24 = put_u56(1, 15820200132764983, 7) in
  let w25 = put_u56(1, 28773356836042294, 7) in
  let w26 = put_u56(1, 15256162764404016, 7) in
  let w27 = put_u56(1, 15253736912872504, 7) in
  let w28 = put_u56(1, 175972913, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;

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

fn m_actor(ai:int) -> int =
  ((eq_u56(ai, 0, 491496170337, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn m_auth(ai:int) -> int =
  ((eq_u56(ai, 0, 29680695374017889, 7) == 1) && (eq_u56(ai, 7, 31092, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

fn m_flags(ai:int) -> int =
  ((eq_u56(ai, 0, 495655677030, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn m_cancel(ai:int) -> int =
  ((eq_u56(ai, 0, 119182715674979, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

effect(write)
fn put_i64_ln(fd:int, v:int) -> int =
  let w0 = v < 0 ? (let a = sys_write_byte(fd, 45) in let b = sys_write_byte(fd, 49) in a + b) :
           sys_write_byte(fd, 48 + (v % 10)) in
  let w1 = sys_write_byte(fd, 10) in
  w0 + w1;

fn valid_msg(p:int, d:int, m:int, k:int) -> int =
  (p >= 0 && p <= 1 && d >= 0 && d <= 2 && m >= 0 && m <= 1 && k >= 0 && k <= 1) ? 1 : 0;

fn disc_actor(p:int, d:int, m:int, k:int) -> int =
  valid_msg(p, d, m, k) == 0 ? (0 - 1) :
  ((p == 0 || d == 0) ? 0 : (d == 1 ? 1 : ((m == 1 && k == 1) ? 2 : 3)));

fn disc_flags(p:int, d:int, m:int, k:int) -> int =
  valid_msg(p, d, m, k) == 0 ? (0 - 1) :
  ((p == 0 || d == 0 || d == 1) ? 1 : ((m == 1 && k == 1) ? 0 : 5));

fn disc_cancel(ca:int, hs:int, he:int, ma:int) -> int =
  (ca < 0 || ca > 1 || hs < 0 || hs > 1 || he < 0 || he > 1 || ma < 0 || ma > 1) ? (0 - 1) :
  (ca != 1 ? 0 : ((hs == 1 && (he == 0 || ma == 1)) ? 1 : 0));

fn parse_bad_eval(argc:int) -> int =
  (argc >= 4 && parse_i64_ok(3) == 0) ? 1 :
  ((argc >= 5 && parse_i64_ok(4) == 0) ? 1 :
   ((argc >= 6 && parse_i64_ok(5) == 0) ? 1 :
    ((argc >= 7 && parse_i64_ok(6) == 0) ? 1 : 0)));

effect(write, exit_group)
fn cmd_eval(argc:int) -> int =
  parse_bad_eval(argc) == 1 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = argc >= 4 ? parse_i64_val(3) : 0 in
   let v1 = argc >= 5 ? parse_i64_val(4) : 0 in
   let v2 = argc >= 6 ? parse_i64_val(5) : 0 in
   let v3 = argc >= 7 ? parse_i64_val(6) : 0 in
   let n = argc - 3 in
   (m_actor(2) == 1 || m_auth(2) == 1) ? (let w = put_i64_ln(1, n < 4 ? (0 - 1) : disc_actor(v0, v1, v2, v3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (m_flags(2) == 1 ? (let w = put_i64_ln(1, n < 4 ? (0 - 1) : disc_flags(v0, v1, v2, v3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (m_cancel(2) == 1 ? (let w = put_i64_ln(1, n < 4 ? (0 - 1) : disc_cancel(v0, v1, v2, v3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));

effect(write, exit_group)
fn disc_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? cmd_eval(argc) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
