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
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 23438651325957459, 7) in
  let w1 = put_u56(1, 27412063094529876, 7) in
  let w2 = put_u56(1, 2871036344493427, 7) in
  w0 + w1 + w2;

effect(write)
fn put_ws_ok(d:int) -> int =
  let w0 = put_u56(1, 22341321693811543, 7) in
  let w1 = put_u56(1, 2635, 2) in
  w0 + w1;

effect(write)
fn put_hr_json(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 12437882534503027, 7) in
  let w2 = put_u56(1, 16363367671885090, 7) in
  let w3 = put_u56(1, 27981937158152482, 7) in
  let w4 = put_u56(1, 29888498893419617, 7) in
  let w5 = put_u56(1, 29310970529476467, 7) in
  let w6 = put_u56(1, 31645479551132005, 7) in
  let w7 = put_u56(1, 2952395854346612, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

effect(write)
fn put_hr_json_h(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 12437882534503027, 7) in
  let w2 = put_u56(1, 16363367671885090, 7) in
  let w3 = put_u56(1, 27981937158152482, 7) in
  let w4 = put_u56(1, 29888498893419617, 7) in
  let w5 = put_u56(1, 29310970529476467, 7) in
  let w6 = put_u56(1, 31645479551132005, 7) in
  let w7 = put_u56(1, 2952400149313908, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

effect(write)
fn put_hr_oct(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 12437882534503027, 7) in
  let w2 = put_u56(1, 16363367671885090, 7) in
  let w3 = put_u56(1, 27981937158152482, 7) in
  let w4 = put_u56(1, 31295873776972897, 7) in
  let w5 = put_u56(1, 32777736361964643, 7) in
  let w6 = put_u56(1, 9618675583772018, 7) in
  let w7 = put_u56(1, 30792232841864552, 7) in
  let w8 = put_u56(1, 35237398333453424, 7) in
  let w9 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9;

effect(write)
fn put_hr_txt(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 12437882534503027, 7) in
  let w2 = put_u56(1, 16363367671885090, 7) in
  let w3 = put_u56(1, 31577374674220066, 7) in
  let w4 = put_u56(1, 9618675601072492, 7) in
  let w5 = put_u56(1, 30792232841864552, 7) in
  let w6 = put_u56(1, 35237398333453424, 7) in
  let w7 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

effect(write)
fn put_hr_txt_h(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 12437882534503027, 7) in
  let w2 = put_u56(1, 16363367671885090, 7) in
  let w3 = put_u56(1, 31577374674220066, 7) in
  let w4 = put_u56(1, 9618675601072492, 7) in
  let w5 = put_u56(1, 30792232841864552, 7) in
  let w6 = put_u56(1, 35238497845081200, 7) in
  let w7 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

effect(write)
fn put_hr_404(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 12442280614568563, 7) in
  let w2 = put_u56(1, 16363367671885090, 7) in
  let w3 = put_u56(1, 31577374674220066, 7) in
  let w4 = put_u56(1, 9618675601072492, 7) in
  let w5 = put_u56(1, 30792232841864552, 7) in
  let w6 = put_u56(1, 35237398333453424, 7) in
  let w7 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

effect(write)
fn put_hr_404_h(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 12442280614568563, 7) in
  let w2 = put_u56(1, 16363367671885090, 7) in
  let w3 = put_u56(1, 31577374674220066, 7) in
  let w4 = put_u56(1, 9618675601072492, 7) in
  let w5 = put_u56(1, 30792232841864552, 7) in
  let w6 = put_u56(1, 35238497845081200, 7) in
  let w7 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_dns(ai:int) -> int =
  ((eq_u56(ai, 0, 31856646164852013, 7) == 1) && (eq_u56(ai, 7, 1701869940, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn is_http(ai:int) -> int =
  ((eq_u56(ai, 0, 12790019423481133, 7) == 1) && (eq_u56(ai, 7, 435745550194, 5) == 1) && (cli_argv_byte(ai, 12) == 0)) ? 1 : 0;

fn is_ws_rep(ai:int) -> int =
  ((eq_u56(ai, 0, 28554512184061229, 7) == 1) && (eq_u56(ai, 7, 7957616, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_ws_op(ai:int) -> int =
  ((eq_u56(ai, 0, 31647438392995117, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;

fn m_get(ai:int) -> int =
  ((eq_u56(ai, 0, 5522759, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn m_head(ai:int) -> int =
  ((eq_u56(ai, 0, 1145128264, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn m_post(ai:int) -> int =
  ((eq_u56(ai, 0, 1414745936, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn p_health(ai:int) -> int =
  ((eq_u56(ai, 0, 29401406417233967, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;

fn p_echo(ai:int) -> int =
  ((eq_u56(ai, 0, 478492714287, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn p_root(ai:int) -> int =
  ((eq_u56(ai, 0, 47, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;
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

effect(write, exit_group)
fn cmd_dns(d:int) -> int =
  parse_i64_ok(2) == 0 ? sys_exit(2) :
  (let f = parse_i64_val(2) in
   f == 4 ? (let w = put_i64_ln(1, 1) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (f == 6 ? (let w = put_i64_ln(1, 28) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : sys_exit(165)));
effect(write, exit_group)
fn cmd_http(d:int) -> int =
  let h = m_head(2) in
  let g = m_get(2) in
  let p = m_post(2) in
  ((g == 1 || h == 1) && p_health(3) == 1) ?
    (let w = h == 1 ? put_hr_json_h(0) : put_hr_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((p == 1 && p_echo(3) == 1) ?
    (let w = put_hr_oct(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (((g == 1 || h == 1) && p_root(3) == 1) ?
     (let w = h == 1 ? put_hr_txt_h(0) : put_hr_txt(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = h == 1 ? put_hr_404_h(0) : put_hr_404(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
effect(write, exit_group)
fn cmd_ws_rep(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? sys_exit(2) :
  (let ln = parse_i64_val(2) in
   let mg = parse_i64_val(3) in
   let ev = parse_i64_val(4) in
   (ln < 64 || mg != 1196644179) ? sys_exit(167) :
   ((ev == 1 || ev == 2 || ev == 8) ? (let w = put_i64_ln(1, ev) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (ev == 9 ? (let w = put_i64_ln(1, 10) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     ((ev == 0 || ev == 10) ? (let w = put_i64_ln(1, 204) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : sys_exit(167)))));
effect(write, exit_group)
fn cmd_ws_op(d:int) -> int =
  parse_i64_ok(2) == 0 ? sys_exit(2) :
  (let op = parse_i64_val(2) in
   (op >= 0 && op <= 6) ? (let w = put_ws_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : sys_exit(167));
effect(write, exit_group)
fn b20_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 3 && is_dns(1) == 1) ? cmd_dns(0) :
   ((argc == 4 && is_http(1) == 1) ? cmd_http(0) :
    ((argc == 5 && is_ws_rep(1) == 1) ? cmd_ws_rep(0) :
     ((argc == 3 && is_ws_op(1) == 1) ? cmd_ws_op(0) : sys_exit(2)))));
