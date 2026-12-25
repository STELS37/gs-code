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

fn eq_self(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;
fn eq_inc(ai:int) -> int =
  ((eq_u56(ai, 0, 28554744027491629, 7) == 1) && (eq_u56(ai, 7, 1953391981, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;
fn eq_reuse(ai:int) -> int =
  ((eq_u56(ai, 0, 28555920698125613, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
fn eq_cp(ai:int) -> int =
  ((eq_u56(ai, 0, 31575149495135533, 7) == 1) && (eq_u56(ai, 7, 7631727, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;
effect(write)
fn put_self(d:int) -> int =
  let w0 = put_u56(1, 23438651325957459, 7) in
  let w1 = put_u56(1, 27412063094529876, 7) in
  let w2 = put_u56(1, 2875434391004531, 7) in
  w0 + w1 + w2;
effect(write)
fn put_ji(d:int) -> int =
  put_u56(1, 249685418619, 5);
effect(write)
fn put_jold(d:int) -> int =
  put_u56(1, 16363363360514604, 7);
effect(write)
fn put_jnext(d:int) -> int =
  let w0 = put_u56(1, 9698209654776364, 7) in
  let w1 = put_u56(1, 58, 1) in
  w0 + w1;
effect(write)
fn put_jj(d:int) -> int =
  put_u56(1, 249685484076, 5);
effect(write)
fn put_jw(d:int) -> int =
  put_u56(1, 249686336044, 5);
effect(write)
fn put_jalt(d:int) -> int =
  let w0 = put_u56(1, 32476727739490860, 7) in
  let w1 = put_u56(1, 33058415792252005, 7) in
  let w2 = put_u56(1, 687461, 3) in
  w0 + w1 + w2;
effect(write)
fn put_jalf(d:int) -> int =
  let w0 = put_u56(1, 32476727739490860, 7) in
  let w1 = put_u56(1, 30506389174641765, 7) in
  let w2 = put_u56(1, 175990131, 4) in
  w0 + w1 + w2;
effect(write)
fn put_jend(d:int) -> int =
  put_u56(1, 2685, 2);
effect(write)
fn put_cpt(d:int) -> int =
  let w0 = put_u56(1, 31630125076521595, 7) in
  let w1 = put_u56(1, 32215940379997039, 7) in
  let w2 = put_u56(1, 175990133, 4) in
  w0 + w1 + w2;
effect(write)
fn put_cpf(d:int) -> int =
  let w0 = put_u56(1, 31630125076521595, 7) in
  let w1 = put_u56(1, 27415472613127023, 7) in
  let w2 = put_u56(1, 45053473644, 5) in
  w0 + w1 + w2;

effect(write)
fn put_i64_fd(fd:int, v:int) -> int =
  let w0 = v < 0 ? sys_write_byte(fd, 45) : 0 in
  let mag = v < 0 ? (0 - v) : v in
  let w1 = put_u_rec(fd, mag) in
  w0 + w1;

effect(write, exit_group)
fn finish(w:int, rc:int) -> int = sys_exit(w < (0 - 1000000) ? 99 : rc);

effect(write, exit_group)
fn do_inc(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? finish(0, 2) :
  (let idx = parse_i64_val(2) in
   let init_v = parse_i64_val(3) in
   let delta = parse_i64_val(4) in
   (init_v < 0 || init_v > 4294967295 || delta < 0 || delta > 4294967295) ? finish(0, 101) :
   (idx < 0 || idx >= 1024) ? finish(0, 101) :
   (let next_v = (init_v + delta) & 4294967295 in
    finish(put_ji(0) + put_i64_fd(1, idx) + put_jold(0) + put_i64_fd(1, init_v) + put_jnext(0) + put_i64_fd(1, next_v) + put_jend(0), 0)));

effect(write, exit_group)
fn do_reuse(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? finish(0, 2) :
  (let i = parse_i64_val(2) in
   let j = parse_i64_val(3) in
   let x = parse_i64_val(4) in
   (x < 0 || x > 4294967295 || i < 0 || i >= 1024 || j < 0 || j >= 1024) ? finish(0, 102) :
   (let w = (i == j) ? ((x + 3) & 4294967295) : x in
    finish(put_ji(0) + put_i64_fd(1, i) + put_jj(0) + put_i64_fd(1, j) + put_jw(0) + put_i64_fd(1, w) +
           ((i == j) ? put_jalt(0) : put_jalf(0)), 0)));

effect(write, exit_group)
fn do_cp(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ? finish(0, 2) :
  (let conf = parse_i64_val(2) in
   let bid = parse_i64_val(3) in
   let offer = parse_i64_val(4) in
   ((conf != 0 && conf != 1) || bid < 0 || offer <= 0) ? finish(0, 103) :
   ((conf == 1 || (bid > 0 && bid < offer)) ? finish(put_cpt(0), 0) : finish(put_cpf(0), 0)));

effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac == 2 && eq_self(1) == 1 ? finish(put_self(0), 0) :
  ac == 5 && eq_inc(1) == 1 ? do_inc(0) :
  ac == 5 && eq_reuse(1) == 1 ? do_reuse(0) :
  ac == 5 && eq_cp(1) == 1 ? do_cp(0) :
  finish(0, 2);
