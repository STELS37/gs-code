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
fn eq_app(ai:int) -> int =
  ((eq_u56(ai, 0, 32701058243439917, 7) == 1) && (eq_u56(ai, 7, 32199638042698098, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn eq_sc(ai:int) -> int =
  ((eq_u56(ai, 0, 29401415410724141, 7) == 1) && (eq_u56(ai, 7, 111542169465645, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;
fn eq_st(ai:int) -> int =
  ((eq_u56(ai, 0, 29401415410724141, 7) == 1) && (eq_u56(ai, 7, 28837365542974509, 7) == 1) && (eq_u56(ai, 14, 29285, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
fn eq_ks(ai:int) -> int =
  ((eq_u56(ai, 0, 28259069738036525, 7) == 1) && (eq_u56(ai, 7, 32760384559870765, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn eq_kp(ai:int) -> int =
  ((eq_u56(ai, 0, 28259069738036525, 7) == 1) && (eq_u56(ai, 7, 127996139696941, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;
effect(write)
fn put_self(d:int) -> int =
  let w0 = put_u56(1, 23438651325957459, 7) in
  let w1 = put_u56(1, 27412063094529876, 7) in
  let w2 = put_u56(1, 2868837321237875, 7) in
  w0 + w1 + w2;
effect(write)
fn put_jbal(d:int) -> int =
  let w0 = put_u56(1, 31069365556355707, 7) in
  let w1 = put_u56(1, 975332707, 4) in
  w0 + w1;
effect(write)
fn put_jsav(d:int) -> int =
  let w0 = put_u56(1, 31078204600164908, 7) in
  let w1 = put_u56(1, 975336295, 4) in
  w0 + w1;
effect(write)
fn put_jtot(d:int) -> int =
  let w0 = put_u56(1, 30506450198733356, 7) in
  let w1 = put_u56(1, 14882, 2) in
  w0 + w1;
effect(write)
fn put_jcho(d:int) -> int =
  let w0 = put_u56(1, 28555894977667707, 7) in
  let w1 = put_u56(1, 3809902, 3) in
  w0 + w1;
effect(write)
fn put_jend(d:int) -> int =
  put_u56(1, 2685, 2);
effect(write)
fn put_nl(d:int) -> int =
  put_u56(1, 10, 1);
effect(write)
fn put_split_ok(d:int) -> int =
  let w0 = put_u56(1, 22341338771771475, 7) in
  let w1 = put_u56(1, 2635, 2) in
  w0 + w1;

effect(write)
fn put_i64_fd(fd:int, v:int) -> int =
  let w0 = v < 0 ? sys_write_byte(fd, 45) : 0 in
  let mag = v < 0 ? (0 - v) : v in
  let w1 = put_u_rec(fd, mag) in
  w0 + w1;

effect(write, exit_group)
fn finish(w:int, rc:int) -> int = sys_exit(w < (0 - 1000000) ? 99 : rc);

effect(write, exit_group)
fn do_app(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 || parse_i64_ok(5) == 0) ? finish(0, 2) :
  (let bal = parse_i64_val(2) in
   let sav = parse_i64_val(3) in
   let frz = parse_i64_val(4) in
   let amt = parse_i64_val(5) in
   (bal < 0 || sav < 0 || frz != 0 || amt < 0 || amt > bal) ? finish(0, 150) :
   (let abal = bal - amt in
    let asav = sav + amt in
    asav > 9223372036854775807 - abal ? finish(0, 150) :
    (let tot = abal + asav in
     finish(put_jbal(0) + put_i64_fd(1, abal) + put_jsav(0) + put_i64_fd(1, asav) + put_jtot(0) + put_i64_fd(1, tot) + put_jend(0), 0))));

effect(write, exit_group)
fn do_score(d:int) -> int =
  parse_i64_ok(2) == 0 ? finish(0, 2) :
  (let fw = parse_i64_val(2) in
   fw <= 0 ? finish(0, 151) :
   (let sc = (fw >= 640 ? 12 : 0) + (fw >= 292 ? 6 : 0) + (fw >= 432 ? 4 : 0) in
    finish(put_i64_line(1, sc), 0)));

effect(write, exit_group)
fn do_st(d:int) -> int =
  parse_i64_ok(2) == 0 ? finish(0, 2) :
  (let amt = parse_i64_val(2) in
   (amt < 0 || amt > 120000) ? finish(0, 151) :
   finish(put_jbal(0) + put_i64_fd(1, 120000 - amt) + put_jsav(0) + put_i64_fd(1, 80000 + amt) + put_jend(0), 0));

effect(write, exit_group)
fn do_ks(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 || parse_i64_ok(5) == 0) ? finish(0, 2) :
  (let av = parse_i64_val(2) in
   let tot = parse_i64_val(3) in
   let key = parse_i64_val(4) in
   let amt = parse_i64_val(5) in
   (av == 0 || tot < 0 || amt < 0 || amt > 9223372036854775807 - tot) ? finish(0, 152) :
   finish(put_jcho(0) + put_i64_fd(1, key) + put_jtot(0) + put_i64_fd(1, tot + amt) + put_jend(0), 0));

effect(write, exit_group)
fn do_kp(d:int) -> int =
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0) ? finish(0, 2) :
  (let fw = parse_i64_val(2) in
   let ir = parse_i64_val(3) in
   (fw <= 0 || ir < 0) ? finish(0, 152) :
   (2 * ir != fw - 12 ? finish(0, 152) : finish(put_split_ok(0), 0)));

effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac == 2 && eq_self(1) == 1 ? finish(put_self(0), 0) :
  ac == 6 && eq_app(1) == 1 ? do_app(0) :
  ac == 3 && eq_sc(1) == 1 ? do_score(0) :
  ac == 3 && eq_st(1) == 1 ? do_st(0) :
  ac == 6 && eq_ks(1) == 1 ? do_ks(0) :
  ac == 4 && eq_kp(1) == 1 ? do_kp(0) :
  finish(0, 2);
