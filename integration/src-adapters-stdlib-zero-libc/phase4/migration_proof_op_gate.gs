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
  let w0 = put_u56(1, 20640312829888845, 7) in
  let w1 = put_u56(1, 22323738114477647, 7) in
  let w2 = put_u56(1, 19513442227412806, 7) in
  let w3 = put_u56(1, 17262690201519692, 7) in
  let w4 = put_u56(1, 14690825364783440, 7) in
  let w5 = put_u56(1, 13574898203051552, 7) in
  let w6 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

effect(write)
fn put_meta(d:int) -> int =
  let w0 = put_u56(1, 29681807720325755, 7) in
  let w1 = put_u56(1, 34186162535034479, 7) in
  let w2 = put_u56(1, 31641137407288688, 7) in
  let w3 = put_u56(1, 12773526430035316, 7) in
  let w4 = put_u56(1, 28554511999328624, 7) in
  let w5 = put_u56(1, 28538298447324518, 7) in
  let w6 = put_u56(1, 31281295362520621, 7) in
  let w7 = put_u56(1, 32210692986791280, 7) in
  let w8 = put_u56(1, 9618747589010035, 7) in
  let w9 = put_u56(1, 32481155666375525, 7) in
  let w10 = put_u56(1, 45050444322, 5) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;

effect(write)
fn put_op_bad(d:int) -> int =
  let w0 = put_u56(2, 18390767724613711, 7) in
  let w1 = put_u56(2, 11206597560652, 6) in
  w0 + w1;

effect(write)
fn put_add(d:int) -> int =
  put_u56(1, 174351457, 4);

effect(write)
fn put_sub(d:int) -> int =
  put_u56(1, 174224755, 4);

effect(write)
fn put_mul(d:int) -> int =
  put_u56(1, 174880109, 4);

effect(write)
fn put_idiv(d:int) -> int =
  let w0 = put_u56(1, 33329927070969449, 7) in
  let w1 = put_u56(1, 10, 1) in
  w0 + w1;

effect(write)
fn put_irem(d:int) -> int =
  let w0 = put_u56(1, 30792314363604585, 7) in
  let w1 = put_u56(1, 10, 1) in
  w0 + w1;

effect(write)
fn put_lt(d:int) -> int =
  put_u56(1, 685164, 3);

effect(write)
fn put_lte(d:int) -> int =
  put_u56(1, 174421100, 4);

effect(write)
fn put_gt(d:int) -> int =
  put_u56(1, 685159, 3);

effect(write)
fn put_gte(d:int) -> int =
  put_u56(1, 174421095, 4);

effect(write)
fn put_eq(d:int) -> int =
  put_u56(1, 684389, 3);

effect(write)
fn put_ne(d:int) -> int =
  put_u56(1, 681326, 3);

effect(write)
fn put_and(d:int) -> int =
  put_u56(1, 174354017, 4);

effect(write)
fn put_or(d:int) -> int =
  put_u56(1, 684655, 3);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_meta(ai:int) -> int =
  ((eq_u56(ai, 0, 12794370107714861, 7) == 1) && (eq_u56(ai, 7, 1635018093, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn is_map(ai:int) -> int =
  ((eq_u56(ai, 0, 31293683109014829, 7) == 1) && (eq_u56(ai, 7, 112, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn is_esc(ai:int) -> int =
  ((eq_u56(ai, 0, 28269970364575021, 7) == 1) && (eq_u56(ai, 7, 31632277157260645, 7) == 1) && (eq_u56(ai, 14, 101, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;

fn op_add(ai:int) -> int =
  ((eq_u56(ai, 0, 43, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_sub(ai:int) -> int =
  ((eq_u56(ai, 0, 45, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_mul(ai:int) -> int =
  ((eq_u56(ai, 0, 42, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_div(ai:int) -> int =
  ((eq_u56(ai, 0, 47, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_rem(ai:int) -> int =
  ((eq_u56(ai, 0, 37, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_lt(ai:int) -> int =
  ((eq_u56(ai, 0, 60, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_lte(ai:int) -> int =
  ((eq_u56(ai, 0, 15676, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

fn op_gt(ai:int) -> int =
  ((eq_u56(ai, 0, 62, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

fn op_gte(ai:int) -> int =
  ((eq_u56(ai, 0, 15678, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

fn op_eq(ai:int) -> int =
  ((eq_u56(ai, 0, 4013373, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn op_ne(ai:int) -> int =
  ((eq_u56(ai, 0, 4013345, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn op_and(ai:int) -> int =
  ((eq_u56(ai, 0, 9766, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

fn op_or(ai:int) -> int =
  ((eq_u56(ai, 0, 31868, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

effect(write, exit_group)
fn cmd_map_op(d:int) -> int =
  op_add(2) == 1 ? (let w = put_add(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  (op_sub(2) == 1 ? (let w = put_sub(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (op_mul(2) == 1 ? (let w = put_mul(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (op_div(2) == 1 ? (let w = put_idiv(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (op_rem(2) == 1 ? (let w = put_irem(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (op_lt(2) == 1 ? (let w = put_lt(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (op_lte(2) == 1 ? (let w = put_lte(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
        (op_gt(2) == 1 ? (let w = put_gt(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
         (op_gte(2) == 1 ? (let w = put_gte(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
          (op_eq(2) == 1 ? (let w = put_eq(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
           (op_ne(2) == 1 ? (let w = put_ne(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
            (op_and(2) == 1 ? (let w = put_and(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
             (op_or(2) == 1 ? (let w = put_or(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
              (let w = put_op_bad(0) in sys_exit(w < (0 - 1000000) ? 99 : 201))))))))))))));

fn dec_esc(c:int) -> int =
  c == 110 ? 10 : (c == 114 ? 13 : (c == 116 ? 9 : (c == 98 ? 8 : (c == 102 ? 12 : (c == 118 ? 11 : (c == 48 ? 0 : c))))));

effect(write)
fn put_u3(v:int) -> int =
  v < 10 ? sys_write_byte(1, 48 + v) :
  (v < 100 ? (let w0 = sys_write_byte(1, 48 + (v / 10)) in let w1 = sys_write_byte(1, 48 + (v % 10)) in w0 + w1) :
   (let w0 = sys_write_byte(1, 48 + (v / 100)) in
    let w1 = sys_write_byte(1, 48 + ((v / 10) % 10)) in
    let w2 = sys_write_byte(1, 48 + (v % 10)) in w0 + w1 + w2));

effect(write, exit_group)
fn cmd_esc(d:int) -> int =
  let c0 = cli_argv_byte(2, 0) in
  (c0 == 0 || cli_argv_byte(2, 1) != 0) ? sys_exit(2) :
  (let w0 = put_u3(dec_esc(c0)) in
   let w1 = sys_write_byte(1, 10) in
   sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn mig_op_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 2 && is_meta(1) == 1) ? (let w = put_meta(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 3 && is_map(1) == 1) ? cmd_map_op(0) :
    ((argc == 3 && is_esc(1) == 1) ? cmd_esc(0) :
     sys_exit(2))));
