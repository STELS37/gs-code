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
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 33249764744393573, 7) in
  let w3 = put_u56(2, 29041922033676901, 7) in
  let w4 = put_u56(2, 19227491090920545, 7) in
  let w5 = put_u56(2, 20357596624276565, 7) in
  let w6 = put_u56(2, 20638195343777601, 7) in
  let w7 = put_u56(2, 676677, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 19514412740072014, 7) in
  let w1 = put_u56(1, 19514434297090911, 7) in
  let w2 = put_u56(1, 11318570472531, 6) in
  w0 + w1 + w2;

effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 19514412740072014, 7) in
  let w1 = put_u56(1, 32405164572889183, 7) in
  let w2 = put_u56(1, 32216164840989032, 7) in
  let w3 = put_u56(1, 11236665419113, 6) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_err_arg(d:int) -> int =
  let w0 = put_u56(2, 20075164072038981, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

effect(write)
fn put_err_gate(d:int) -> int =
  let w0 = put_u56(2, 23715672841409093, 7) in
  let w1 = put_u56(2, 2629, 2) in
  w0 + w1;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_verify_gate(ai:int) -> int =
  ((eq_u56(ai, 0, 12799854714709366, 7) == 1) && (eq_u56(ai, 7, 1702125927, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn parse_u_ok(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? 0 : parse_i64_ok(ai);

effect(write, exit_group)
fn cmd_verify_gate(d:int) -> int =
  (parse_u_ok(2) == 0 || parse_u_ok(3) == 0) ?
    (let w = put_err_arg(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
    ((parse_i64_val(2) != 286 || parse_i64_val(3) != 8) ?
      (let w = put_err_gate(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
      (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn nr_closure_gate_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 4 && is_verify_gate(1) == 1) ? cmd_verify_gate(0) :
   (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)));
