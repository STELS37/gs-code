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
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 23159328246552912, 7) in
  let w1 = put_u56(1, 23748687985988673, 7) in
  let w2 = put_u56(1, 21468322612990041, 7) in
  let w3 = put_u56(1, 22585430520452166, 7) in
  let w4 = put_u56(1, 9062386268066625, 7) in
  let w5 = put_u56(1, 2867776713212230, 7) in
  w0 + w1 + w2 + w3 + w4 + w5;

effect(write)
fn put_type_err(d:int) -> int =
  let w0 = put_u56(2, 12787798724868464, 7) in
  let w1 = put_u56(2, 32701075205224549, 7) in
  let w2 = put_u56(2, 31918213430603897, 7) in
  let w3 = put_u56(2, 11426315004277, 6) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_op_err(d:int) -> int =
  let w0 = put_u56(2, 24016968925270095, 7) in
  let w1 = put_u56(2, 19216526876823632, 7) in
  let w2 = put_u56(2, 667965, 3) in
  w0 + w1 + w2;

effect(write)
fn put_int(d:int) -> int =
  put_u56(1, 175402601, 4);

effect(write)
fn put_bool(d:int) -> int =
  put_u56(1, 44768915298, 5);

effect(write)
fn put_text(d:int) -> int =
  put_u56(1, 44903720308, 5);

effect(write)
fn put_ints(d:int) -> int =
  put_u56(1, 44886683241, 5);

effect(write)
fn put_bin(d:int) -> int =
  put_u56(1, 172902722, 4);

effect(write)
fn put_cmp(d:int) -> int =
  put_u56(1, 173034819, 4);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_norm_type(ai:int) -> int =
  ((eq_u56(ai, 0, 12786712215170349, 7) == 1) && (eq_u56(ai, 7, 1701869940, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn is_check_op(ai:int) -> int =
  ((eq_u56(ai, 0, 30227109702217005, 7) == 1) && (eq_u56(ai, 7, 7368493, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn t_int(ai:int) -> int =
  ((eq_u56(ai, 0, 7630441, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn t_bool(ai:int) -> int =
  ((eq_u56(ai, 0, 1819242338, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn t_str(ai:int) -> int =
  ((eq_u56(ai, 0, 7500915, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn t_text(ai:int) -> int =
  ((eq_u56(ai, 0, 1954047348, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn t_ints(ai:int) -> int =
  ((eq_u56(ai, 0, 1937010281, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn t_list_lo(ai:int) -> int =
  ((eq_u56(ai, 0, 31078088954833260, 7) == 1) && (eq_u56(ai, 7, 23924, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

fn t_list_hi(ai:int) -> int =
  ((eq_u56(ai, 0, 31078088954833228, 7) == 1) && (eq_u56(ai, 7, 23924, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

fn op_add(ai:int) -> int =
  ((eq_u56(ai, 0, 43, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_sub(ai:int) -> int =
  ((eq_u56(ai, 0, 45, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_mul(ai:int) -> int =
  ((eq_u56(ai, 0, 42, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_eq(ai:int) -> int =
  ((eq_u56(ai, 0, 15677, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

fn op_ne(ai:int) -> int =
  ((eq_u56(ai, 0, 15649, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

fn op_lt(ai:int) -> int =
  ((eq_u56(ai, 0, 60, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_le(ai:int) -> int =
  ((eq_u56(ai, 0, 15676, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

fn op_gt(ai:int) -> int =
  ((eq_u56(ai, 0, 62, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_ge(ai:int) -> int =
  ((eq_u56(ai, 0, 15678, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

effect(write, exit_group)
fn cmd_norm_type(d:int) -> int =
  t_int(2) == 1 ? (let w = put_int(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  (t_bool(2) == 1 ? (let w = put_bool(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((t_str(2) == 1 || t_text(2) == 1) ? (let w = put_text(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    ((t_ints(2) == 1 || t_list_lo(2) == 1 || t_list_hi(2) == 1) ? (let w = put_ints(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = put_type_err(0) in sys_exit(w < (0 - 1000000) ? 99 : 201)))));

effect(write, exit_group)
fn cmd_check_op(d:int) -> int =
  (op_add(2) == 1 || op_sub(2) == 1 || op_mul(2) == 1) ? (let w = put_bin(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((op_eq(2) == 1 || op_ne(2) == 1 || op_lt(2) == 1 || op_le(2) == 1 || op_gt(2) == 1 || op_ge(2) == 1) ?
    (let w = put_cmp(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_op_err(0) in sys_exit(w < (0 - 1000000) ? 99 : 201)));

effect(write, exit_group)
fn py_mig_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 3 && is_norm_type(1) == 1) ? cmd_norm_type(0) :
   ((argc == 3 && is_check_op(1) == 1) ? cmd_check_op(0) :
    sys_exit(2)));
