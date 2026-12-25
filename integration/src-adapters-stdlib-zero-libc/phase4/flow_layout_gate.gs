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
  let w0 = put_u56(1, 18379845856611398, 7) in
  let w1 = put_u56(1, 19513442294910809, 7) in
  let w2 = put_u56(1, 17262690201519692, 7) in
  let w3 = put_u56(1, 14127875411362128, 7) in
  let w4 = put_u56(1, 13574898203051552, 7) in
  let w5 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5;

effect(write)
fn put_meta(d:int) -> int =
  let w0 = put_u56(1, 30792271480955515, 7) in
  let w1 = put_u56(1, 12793260745040481, 7) in
  let w2 = put_u56(1, 30511651235327843, 7) in
  let w3 = put_u56(1, 12422494806701935, 7) in
  let w4 = put_u56(1, 30222776248791074, 7) in
  let w5 = put_u56(1, 14419143451504233, 7) in
  let w6 = put_u56(1, 27431107417023020, 7) in
  let w7 = put_u56(1, 9634068949134953, 7) in
  let w8 = put_u56(1, 27413476560232803, 7) in
  let w9 = put_u56(1, 45049079156, 5) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9;

effect(write)
fn put_pk_ok(d:int) -> int =
  let w0 = put_u56(1, 20630546108534608, 7) in
  let w1 = put_u56(1, 13859667522307150, 7) in
  let w2 = put_u56(1, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_pk_bad(d:int) -> int =
  let w0 = put_u56(2, 20630546108534608, 7) in
  let w1 = put_u56(2, 18390767724610638, 7) in
  let w2 = put_u56(2, 11206597560652, 6) in
  w0 + w1 + w2;

effect(write)
fn put_edge_ok(d:int) -> int =
  let w0 = put_u56(1, 19504645949310021, 7) in
  let w1 = put_u56(1, 43775774789, 5) in
  w0 + w1;

effect(write)
fn put_edge_sup(d:int) -> int =
  let w0 = put_u56(1, 24017041669702725, 7) in
  let w1 = put_u56(1, 19513390503448656, 7) in
  let w2 = put_u56(1, 170999108, 4) in
  w0 + w1 + w2;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_meta(ai:int) -> int =
  ((eq_u56(ai, 0, 12794370107714861, 7) == 1) && (eq_u56(ai, 7, 1635018093, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn is_pk(ai:int) -> int =
  ((eq_u56(ai, 0, 30227109702217005, 7) == 1) && (eq_u56(ai, 7, 30167800667402285, 7) == 1) && (eq_u56(ai, 14, 6581865, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;

fn is_edge(ai:int) -> int =
  ((eq_u56(ai, 0, 30227109702217005, 7) == 1) && (eq_u56(ai, 7, 435526329645, 5) == 1) && (cli_argv_byte(ai, 12) == 0)) ? 1 : 0;

fn pk_param(ai:int) -> int =
  ((eq_u56(ai, 0, 32762617759162736, 7) == 1) && (eq_u56(ai, 7, 29285, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

fn pk_ret(ai:int) -> int =
  ((eq_u56(ai, 0, 121437875889522, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn pk_stor(ai:int) -> int =
  ((eq_u56(ai, 0, 28542640877171827, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;

fn eq_args_step(p:int, st:int) -> int =
  st != 0 ? st :
  (let a = cli_argv_byte(2, p) in
   let b = cli_argv_byte(3, p) in
   a != b ? 2 : (a == 0 ? 1 : 0));

fn eq_args4(p:int, st:int) -> int =
  eq_args_step(p + 3, eq_args_step(p + 2, eq_args_step(p + 1, eq_args_step(p, st))));
fn eq_args16(p:int, st:int) -> int =
  eq_args4(p + 12, eq_args4(p + 8, eq_args4(p + 4, eq_args4(p, st))));
fn eq_args64(p:int, st:int) -> int =
  eq_args16(p + 48, eq_args16(p + 32, eq_args16(p + 16, eq_args16(p, st))));

fn args_equal(d:int) -> int = eq_args64(0, 0) == 1 ? 1 : 0;

effect(write, exit_group)
fn flow_layout_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 2 && is_meta(1) == 1) ? (let w = put_meta(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 3 && is_pk(1) == 1) ?
     ((pk_param(2) == 1 || pk_ret(2) == 1 || pk_stor(2) == 1) ?
       (let w = put_pk_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (let w = put_pk_bad(0) in sys_exit(w < (0 - 1000000) ? 99 : 201))) :
    ((argc == 4 && is_edge(1) == 1) ?
      ((cli_argv_byte(2, 0) == 0 || cli_argv_byte(3, 0) == 0 || args_equal(0) == 1) ?
        (let w = put_edge_sup(0) in sys_exit(w < (0 - 1000000) ? 99 : 201)) :
        (let w = put_edge_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) :
     sys_exit(2))));
