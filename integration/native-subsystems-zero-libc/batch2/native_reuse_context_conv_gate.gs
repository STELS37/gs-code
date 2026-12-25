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

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;
fn is_reuse(ai:int) -> int =
  ((eq_u56(ai, 0, 28555920698125613, 7) == 1) && (eq_u56(ai, 7, 110442424133421, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;
fn is_iso(ai:int) -> int =
  ((eq_u56(ai, 0, 27422298674375981, 7) == 1) && (eq_u56(ai, 7, 1852795252, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;
fn is_worker(ai:int) -> int =
  ((eq_u56(ai, 0, 28547111888301357, 7) == 1) && (eq_u56(ai, 7, 31359671019318642, 7) == 1) && (eq_u56(ai, 14, 110, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27426364816979314, 7) in
  let w2 = put_u56(1, 14137668223202163, 7) in
  let w3 = put_u56(1, 30515164531010609, 7) in
  let w4 = put_u56(1, 2952395854341221, 7) in
  w0 + w1 + w2 + w3 + w4;
effect(write)
fn put_reuse_0(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 32772495123292787, 7) in
  let w2 = put_u56(1, 28259048196564837, 7) in
  let w3 = put_u56(1, 30522925453028386, 7) in
  let w4 = put_u56(1, 12437925218510185, 7) in
  let w5 = put_u56(1, 24057749892393250, 7) in
  let w6 = put_u56(1, 28542696426070894, 7) in
  let w7 = put_u56(1, 28558107084464740, 7) in
  let w8 = put_u56(1, 2685, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8;
effect(write)
fn put_reuse_1(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 32772495123292787, 7) in
  let w2 = put_u56(1, 28259048196564837, 7) in
  let w3 = put_u56(1, 30522925453028386, 7) in
  let w4 = put_u56(1, 12439024730137961, 7) in
  let w5 = put_u56(1, 24057749892393250, 7) in
  let w6 = put_u56(1, 28542696426070894, 7) in
  let w7 = put_u56(1, 28558107084464740, 7) in
  let w8 = put_u56(1, 2685, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8;
effect(write)
fn put_iso_ok(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 32485217816376690, 7) in
  let w2 = put_u56(1, 9680536115178607, 7) in
  let w3 = put_u56(1, 2952624482710586, 7) in
  w0 + w1 + w2 + w3;
fn is_act_0(ai:int) -> int =
  ((eq_u56(ai, 0, 33607025860899440, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
effect(write)
fn put_act_0(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27972822095983986, 7) in
  let w2 = put_u56(1, 9634068764256628, 7) in
  let w3 = put_u56(1, 33607025860899440, 7) in
  let w4 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4;
fn is_act_1(ai:int) -> int =
  ((eq_u56(ai, 0, 133532402673005, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_act_1(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27972822095983986, 7) in
  let w2 = put_u56(1, 9634068764256628, 7) in
  let w3 = put_u56(1, 9703681610835309, 7) in
  let w4 = put_u56(1, 2685, 2) in
  w0 + w1 + w2 + w3 + w4;
fn is_act_2(ai:int) -> int =
  ((eq_u56(ai, 0, 126948300911731, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_act_2(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27972822095983986, 7) in
  let w2 = put_u56(1, 9634068764256628, 7) in
  let w3 = put_u56(1, 9697097509074035, 7) in
  let w4 = put_u56(1, 2685, 2) in
  w0 + w1 + w2 + w3 + w4;
fn is_act_3(ai:int) -> int =
  ((eq_u56(ai, 0, 7239026, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
effect(write)
fn put_act_3(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27972822095983986, 7) in
  let w2 = put_u56(1, 9634068764256628, 7) in
  let w3 = put_u56(1, 11532564854130, 6) in
  w0 + w1 + w2 + w3;
fn is_act_4(ai:int) -> int =
  ((eq_u56(ai, 0, 29400277126112626, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
effect(write)
fn put_act_4(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27972822095983986, 7) in
  let w2 = put_u56(1, 9634068764256628, 7) in
  let w3 = put_u56(1, 29400277126112626, 7) in
  let w4 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4;
fn is_act_5(ai:int) -> int =
  ((eq_u56(ai, 0, 127996155557235, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_act_5(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27972822095983986, 7) in
  let w2 = put_u56(1, 9634068764256628, 7) in
  let w3 = put_u56(1, 9698145363719539, 7) in
  let w4 = put_u56(1, 2685, 2) in
  w0 + w1 + w2 + w3 + w4;
fn is_act_6(ai:int) -> int =
  ((eq_u56(ai, 0, 29117702705409891, 7) == 1) && (eq_u56(ai, 7, 101, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
effect(write)
fn put_act_6(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27972822095983986, 7) in
  let w2 = put_u56(1, 9634068764256628, 7) in
  let w3 = put_u56(1, 29117702705409891, 7) in
  let w4 = put_u56(1, 175972965, 4) in
  w0 + w1 + w2 + w3 + w4;
fn is_act_7(ai:int) -> int =
  ((eq_u56(ai, 0, 33055912535813992, 7) == 1) && (eq_u56(ai, 7, 29682834183122018, 7) == 1) && (eq_u56(ai, 14, 28271, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
effect(write)
fn put_act_7(d:int) -> int =
  let w0 = put_u56(1, 32715016804180603, 7) in
  let w1 = put_u56(1, 27972822095983986, 7) in
  let w2 = put_u56(1, 9634068764256628, 7) in
  let w3 = put_u56(1, 33055912535813992, 7) in
  let w4 = put_u56(1, 29682834183122018, 7) in
  let w5 = put_u56(1, 45049081455, 5) in
  w0 + w1 + w2 + w3 + w4 + w5;
fn parse_u64_ok(ai:int) -> int =
  (cli_argv_byte(ai, 0) != 45 && parse_i64_ok(ai) == 1) ? 1 : 0;

fn sp_step(ai:int, pos:int, st:int) -> int =
  ((st & 3) != 0) ? st :
  (let c0 = cli_argv_byte(ai, pos) in
   c0 == 0 ? (st | 1) :
   (((st & 4) != 0 && c0 == 46 && cli_argv_byte(ai, pos + 1) == 46 &&
     (let c2 = cli_argv_byte(ai, pos + 2) in (c2 == 47 || c2 == 0))) ? (st | 2) :
    ((st & (0 - 5)) | (c0 == 47 ? 4 : 0))));

fn sp_4(ai:int, pos:int, st:int) -> int =
  let s1 = sp_step(ai, pos, st) in
  let s2 = sp_step(ai, pos + 1, s1) in
  let s3 = sp_step(ai, pos + 2, s2) in
  sp_step(ai, pos + 3, s3);

fn sp_16(ai:int, pos:int, st:int) -> int =
  let s1 = sp_4(ai, pos, st) in
  let s2 = sp_4(ai, pos + 4, s1) in
  let s3 = sp_4(ai, pos + 8, s2) in
  sp_4(ai, pos + 12, s3);

fn sp_64(ai:int, pos:int, st:int) -> int =
  let s1 = sp_16(ai, pos, st) in
  let s2 = sp_16(ai, pos + 16, s1) in
  let s3 = sp_16(ai, pos + 32, s2) in
  sp_16(ai, pos + 48, s3);

fn is_safe_relpath(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  (c0 == 0 || c0 == 47) ? 0 :
  (let s = sp_64(ai, 0, 4) in (s & 2) != 0 ? 0 : 1);

effect(write, exit_group)
fn do_reuse(d:int) -> int =
  (parse_u64_ok(3) == 0 || parse_u64_ok(4) == 0 || parse_u64_ok(5) == 0 ||
   parse_u64_ok(6) == 0 || parse_u64_ok(7) == 0 || parse_u64_ok(8) == 0) ? sys_exit(2) :
  (let is_sym = parse_i64_val(3) in let claimed = parse_i64_val(4) in
   let pre = parse_i64_val(5) in let mid = parse_i64_val(6) in
   let idx_ok = parse_i64_val(7) in let eq = parse_i64_val(8) in
   idx_ok == 0 ? sys_exit(44) :
   ((is_sym != 0 || is_safe_relpath(2) == 0) ? sys_exit(42) :
    (eq != 0 ? (let w = put_reuse_0(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     ((claimed == 0 || pre != 0) ? sys_exit(41) :
      (mid != 0 ? sys_exit(43) : (let w = put_reuse_1(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)))))));

effect(write, exit_group)
fn do_iso(d:int) -> int =
  (parse_u64_ok(2) == 0 || parse_u64_ok(3) == 0 || parse_u64_ok(4) == 0 ||
   parse_u64_ok(5) == 0 || parse_u64_ok(6) == 0 || parse_u64_ok(7) == 0) ? sys_exit(2) :
  (let uid = parse_i64_val(2) in let gid = parse_i64_val(3) in
   let pe = parse_i64_val(4) in let rf = parse_i64_val(5) in
   let ec = parse_i64_val(6) in let hm = parse_i64_val(7) in
   (uid != 65534 || gid != 65534 || pe == 0 || rf != 1 || ec != 0 || hm == 0) ? sys_exit(45) :
   (let w = put_iso_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn do_worker(d:int) -> int =
  (parse_u64_ok(3) == 0 || parse_u64_ok(4) == 0) ? sys_exit(2) :
  (let coord = parse_i64_val(3) in let held = parse_i64_val(4) in
   is_act_0(2) == 1 ? (let w = put_act_0(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_act_1(2) == 1 ? (let w = put_act_1(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_act_2(2) == 1 ? (let w = put_act_2(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_act_3(2) == 1 ? (let w = put_act_3(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_act_4(2) == 1 ? (let w = put_act_4(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_act_5(2) == 1 ? ((coord != 0 && held != 0) ? sys_exit(47) : (let w = put_act_5(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) : (is_act_6(2) == 1 ? ((coord != 0 && held != 0) ? sys_exit(47) : (let w = put_act_6(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) : (is_act_7(2) == 1 ? ((coord != 0 && held != 0) ? sys_exit(47) : (let w = put_act_7(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) : (sys_exit(46))))))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let ac = cli_argc() in
  (ac == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((ac == 9 && is_reuse(1) == 1) ? do_reuse(0) :
   ((ac == 8 && is_iso(1) == 1) ? do_iso(0) :
    ((ac == 5 && is_worker(1) == 1) ? do_worker(0) : sys_exit(2))));

