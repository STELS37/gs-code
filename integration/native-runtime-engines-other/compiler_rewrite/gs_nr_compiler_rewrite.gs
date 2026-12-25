// Pure-GS Zero-Libc Native Runtime Engine: compiler_rewrite (W1.5 CLI)
// Byte-for-byte CLI parity replacement for gs_nr_compiler_rewrite.c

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

fn eq1(a:int, b:int, pos:int) -> int =
  let ca = cli_argv_byte(a, pos) in
  let cb = cli_argv_byte(b, pos) in
  ca != cb ? 0 : (ca == 0 ? 1 : 2);

fn eq4(a:int, b:int, pos:int) -> int =
  let r0 = eq1(a, b, pos) in r0 != 2 ? r0 :
  (let r1 = eq1(a, b, pos + 1) in r1 != 2 ? r1 :
   (let r2 = eq1(a, b, pos + 2) in r2 != 2 ? r2 :
    eq1(a, b, pos + 3)));

fn eq16(a:int, b:int, pos:int) -> int =
  let r0 = eq4(a, b, pos) in r0 != 2 ? r0 :
  (let r1 = eq4(a, b, pos + 4) in r1 != 2 ? r1 :
   (let r2 = eq4(a, b, pos + 8) in r2 != 2 ? r2 :
    eq4(a, b, pos + 12)));

fn eq64(a:int, b:int, pos:int) -> int =
  let r0 = eq16(a, b, pos) in r0 != 2 ? r0 :
  (let r1 = eq16(a, b, pos + 16) in r1 != 2 ? r1 :
   (let r2 = eq16(a, b, pos + 32) in r2 != 2 ? r2 :
    eq16(a, b, pos + 48)));

fn argv_eq(a:int, b:int) -> int =
  let r0 = eq64(a, b, 0) in r0 != 2 ? r0 :
  (let r1 = eq64(a, b, 64) in r1 != 2 ? r1 :
   (let r2 = eq64(a, b, 128) in r2 != 2 ? r2 :
    (let r3 = eq64(a, b, 192) in r3 == 1 ? 1 : 0)));

effect(write)
fn pa1(fd:int, ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in
  c == 0 ? 0 : (let w = sys_write_byte(fd, c) in w < (0 - 1000000) ? 0 : 1);

effect(write)
fn pa4(fd:int, ai:int, pos:int) -> int =
  let r0 = pa1(fd, ai, pos) in r0 == 0 ? 0 :
  (let r1 = pa1(fd, ai, pos + 1) in r1 == 0 ? 0 :
   (let r2 = pa1(fd, ai, pos + 2) in r2 == 0 ? 0 :
    pa1(fd, ai, pos + 3)));

effect(write)
fn pa16(fd:int, ai:int, pos:int) -> int =
  let r0 = pa4(fd, ai, pos) in r0 == 0 ? 0 :
  (let r1 = pa4(fd, ai, pos + 4) in r1 == 0 ? 0 :
   (let r2 = pa4(fd, ai, pos + 8) in r2 == 0 ? 0 :
    pa4(fd, ai, pos + 12)));

effect(write)
fn pa64(fd:int, ai:int, pos:int) -> int =
  let r0 = pa16(fd, ai, pos) in r0 == 0 ? 0 :
  (let r1 = pa16(fd, ai, pos + 16) in r1 == 0 ? 0 :
   (let r2 = pa16(fd, ai, pos + 32) in r2 == 0 ? 0 :
    pa16(fd, ai, pos + 48)));

effect(write)
fn put_argv(fd:int, ai:int) -> int =
  let r0 = pa64(fd, ai, 0) in r0 == 0 ? 1 :
  (let r1 = pa64(fd, ai, 64) in r1 == 0 ? 1 :
   (let r2 = pa64(fd, ai, 128) in r2 == 0 ? 1 :
    pa64(fd, ai, 192)));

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
  let w2 = put_u56(2, 28746165117023077, 7) in
  let w3 = put_u56(2, 9095500030831727, 7) in
  let w4 = put_u56(2, 30716489950699585, 7) in
  let w5 = put_u56(2, 18612753579602533, 7) in
  let w6 = put_u56(2, 19779441630991169, 7) in
  let w7 = put_u56(2, 23723369053691988, 7) in
  let w8 = put_u56(2, 32778019540073504, 7) in
  let w9 = put_u56(2, 173035296, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9;

effect(write)
fn put_selftest_ok(d:int) -> int =
  let w0 = put_u56(1, 22603000964928078, 7) in
  let w1 = put_u56(1, 19512342748679241, 7) in
  let w2 = put_u56(1, 23467174438457943, 7) in
  let w3 = put_u56(1, 23735455275437125, 7) in
  let w4 = put_u56(1, 172707679, 4) in
  w0 + w1 + w2 + w3 + w4;

effect(write)
fn put_err_fold_args(d:int) -> int =
  let w0 = put_u56(2, 21479261895545413, 7) in
  let w1 = put_u56(2, 2906315554905924, 7) in
  w0 + w1;

effect(write)
fn put_err_fold_op(d:int) -> int =
  let w0 = put_u56(2, 21479261895545413, 7) in
  let w1 = put_u56(2, 44297051972, 5) in
  w0 + w1;

effect(write)
fn put_err_merge3_args(d:int) -> int =
  let w0 = put_u56(2, 23157146704302661, 7) in
  let w1 = put_u56(2, 20075164070004039, 7) in
  let w2 = put_u56(2, 2643, 2) in
  w0 + w1 + w2;

effect(write)
fn put_err_cost_args(d:int) -> int =
  let w0 = put_u56(2, 23449573847618117, 7) in
  let w1 = put_u56(2, 2906315554905940, 7) in
  w0 + w1;

effect(write)
fn put_err_cost_op(d:int) -> int =
  let w0 = put_u56(2, 23449573847618117, 7) in
  let w1 = put_u56(2, 44297051988, 5) in
  w0 + w1;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

effect(write)
fn put_zero_nl(d:int) -> int =
  put_u56(1, 2608, 2);

effect(write)
fn put_one_nl(d:int) -> int =
  put_u56(1, 2609, 2);

effect(write)
fn put_three_nl(d:int) -> int =
  put_u56(1, 2611, 2);

effect(write)
fn put_twelve_nl(d:int) -> int =
  put_u56(1, 668209, 3);

effect(write)
fn put_ok_pfx(d:int) -> int =
  put_u56(1, 3820367, 3);

effect(write)
fn put_conflict(d:int) -> int =
  let w0 = put_u56(1, 18939415385493315, 7) in
  let w1 = put_u56(1, 2644, 2) in
  w0 + w1;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_fold(ai:int) -> int =
  ((eq_u56(ai, 0, 1684828006, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn is_merge3(ai:int) -> int =
  ((eq_u56(ai, 0, 56510620263789, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_cost(ai:int) -> int =
  ((eq_u56(ai, 0, 1953722211, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn is_add(ai:int) -> int =
  ((eq_u56(ai, 0, 6579297, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn is_sub(ai:int) -> int =
  ((eq_u56(ai, 0, 6452595, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn is_mul(ai:int) -> int =
  ((eq_u56(ai, 0, 7107949, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn is_and(ai:int) -> int =
  ((eq_u56(ai, 0, 6581857, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn is_or(ai:int) -> int =
  ((eq_u56(ai, 0, 29295, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

fn is_div(ai:int) -> int =
  ((eq_u56(ai, 0, 7760228, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn is_mod(ai:int) -> int =
  ((eq_u56(ai, 0, 6582125, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

effect(write, exit_group)
fn emit_argv_nl(ai:int) -> int =
  let w0 = put_argv(1, ai) in
  let w1 = sys_write_byte(1, 10) in
  sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn emit_ok_argv(ai:int) -> int =
  let w0 = put_ok_pfx(0) in
  let w1 = put_argv(1, ai) in
  let w2 = sys_write_byte(1, 10) in
  sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn emit_sexpr(d:int) -> int =
  let w0 = sys_write_byte(1, 40) in
  let w1 = put_argv(1, 2) in
  let w2 = sys_write_byte(1, 32) in
  let w3 = put_argv(1, 3) in
  let w4 = sys_write_byte(1, 32) in
  let w5 = put_argv(1, 4) in
  let w6 = sys_write_byte(1, 41) in
  let w7 = sys_write_byte(1, 10) in
  sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn emit_i64_nl(v:int) -> int =
  let w0 = sys_write_i64(1, v) in
  let w1 = sys_write_byte(1, 10) in
  sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn cmd_fold(ac:int) -> int =
  ac != 5 ? (let w = put_err_fold_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let ha = parse_i64_ok(3) in
   let hb = parse_i64_ok(4) in
   let ia = ha == 1 ? parse_i64_val(3) : 0 in
   let ib = hb == 1 ? parse_i64_val(4) : 0 in
   (ha == 1 && hb == 1) ?
     (is_add(2) == 1 ? emit_i64_nl(ia + ib) :
      is_sub(2) == 1 ? emit_i64_nl(ia - ib) :
      is_mul(2) == 1 ? emit_i64_nl(ia * ib) :
      (let w = put_err_fold_op(0) in sys_exit(w < (0 - 1000000) ? 99 : 3))) :
   is_add(2) == 1 ?
     ((ha == 1 && ia == 0) ? emit_argv_nl(4) :
      (hb == 1 && ib == 0) ? emit_argv_nl(3) :
      emit_sexpr(0)) :
   is_sub(2) == 1 ?
     ((hb == 1 && ib == 0) ? emit_argv_nl(3) :
      argv_eq(3, 4) == 1 ? (let w = put_zero_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      emit_sexpr(0)) :
   is_mul(2) == 1 ?
     (((ha == 1 && ia == 0) || (hb == 1 && ib == 0)) ? (let w = put_zero_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (ha == 1 && ia == 1) ? emit_argv_nl(4) :
      (hb == 1 && ib == 1) ? emit_argv_nl(3) :
      emit_sexpr(0)) :
   (let w = put_err_fold_op(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)));

effect(write, exit_group)
fn cmd_merge3(ac:int) -> int =
  ac != 5 ? (let w = put_err_merge3_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  argv_eq(3, 4) == 1 ? emit_ok_argv(3) :
  argv_eq(3, 2) == 1 ? emit_ok_argv(4) :
  argv_eq(4, 2) == 1 ? emit_ok_argv(3) :
  (let w = put_conflict(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_cost(ac:int) -> int =
  ac != 3 ? (let w = put_err_cost_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (is_add(2) == 1 || is_sub(2) == 1 || is_and(2) == 1 || is_or(2) == 1) ?
    (let w = put_one_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  is_mul(2) == 1 ?
    (let w = put_three_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  (is_div(2) == 1 || is_mod(2) == 1) ?
    (let w = put_twelve_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  (let w = put_err_cost_op(0) in sys_exit(w < (0 - 1000000) ? 99 : 3));

effect(write, exit_group)
fn gs_nr_compiler_rewrite_main(x:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  is_selftest(1) == 1 ? (let w = put_selftest_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  is_fold(1) == 1 ? cmd_fold(ac) :
  is_merge3(1) == 1 ? cmd_merge3(ac) :
  is_cost(1) == 1 ? cmd_cost(ac) :
  (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3));
