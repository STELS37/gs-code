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
fn put_i64_raw(fd:int, v:int) -> int =
  v == 0 ? sys_write_byte(fd, 48) :
  (v < 0 ? (let a = sys_write_byte(fd, 45) in let b = put_u_pos(fd, 0 - v) in a + b) :
   put_u_pos(fd, v));

effect(write)
fn put_i64_ln(fd:int, v:int) -> int =
  let w0 = put_i64_raw(fd, v) in
  let w1 = sys_write_byte(fd, 10) in
  w0 + w1;

effect(write)
fn put_st(d:int) -> int =
  let w0 = put_u56(1, 23438651325957459, 7) in
  let w1 = put_u56(1, 27412063094529876, 7) in
  let w2 = put_u56(1, 2867737809610099, 7) in
  w0 + w1 + w2;

effect(write)
fn put_bal(d:int) -> int =
  put_u56(1, 16363397534851707, 7);

effect(write)
fn put_res(d:int) -> int =
  put_u56(1, 16363427667780140, 7);

effect(write)
fn put_lck(d:int) -> int =
  let w0 = put_u56(1, 28547047463068204, 7) in
  let w1 = put_u56(1, 3809892, 3) in
  w0 + w1;

effect(write)
fn put_que(d:int) -> int =
  let w0 = put_u56(1, 28558051270271611, 7) in
  let w1 = put_u56(1, 3809892, 3) in
  w0 + w1;

effect(write)
fn put_del(d:int) -> int =
  let w0 = put_u56(1, 33329961530303020, 7) in
  let w1 = put_u56(1, 63919387669093, 6) in
  w0 + w1;

effect(write)
fn put_snt(d:int) -> int =
  let w0 = put_u56(1, 9698166705431084, 7) in
  let w1 = put_u56(1, 58, 1) in
  w0 + w1;

effect(write)
fn put_end(d:int) -> int =
  put_u56(1, 2685, 2);

fn is_st(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_fund(ai:int) -> int =
  ((eq_u56(ai, 0, 110425578810669, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_smsg(ai:int) -> int =
  ((eq_u56(ai, 0, 12776799263206701, 7) == 1) && (eq_u56(ai, 7, 6779757, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_dlv(ai:int) -> int =
  ((eq_u56(ai, 0, 33329961530305837, 7) == 1) && (eq_u56(ai, 7, 29285, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
effect(write, exit_group)
fn do_fund(bal:int, res:int, lck:int, amt:int) -> int =
  (bal < 0 || res < 0 || lck < 0 || amt <= 0 || amt > bal) ? sys_exit(162) :
  (let w0 = put_bal(0) in let w1 = put_i64_raw(1, bal - amt) in
   let w2 = put_res(0) in let w3 = put_i64_raw(1, res + amt) in
   let w4 = put_lck(0) in let w5 = put_i64_raw(1, lck + amt) in
   let w6 = put_end(0) in
   sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6) < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn do_smsg(mu:int, ms:int) -> int =
  (mu != 0 || ms < 0 || ms >= 60) ? sys_exit(163) :
  (let w = put_i64_ln(1, ms + 1) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn do_dlv(q:int, dl:int, qt:int, s:int, cnt:int) -> int =
  (q < 0 || dl < 0 || qt < 10 || qt > 500 || s < 0 || s > qt || cnt <= 0 || cnt > q || s + cnt > qt) ? sys_exit(164) :
  (let w0 = put_que(0) in let w1 = put_i64_raw(1, q - cnt) in
   let w2 = put_del(0) in let w3 = put_i64_raw(1, dl + cnt) in
   let w4 = put_snt(0) in let w5 = put_i64_raw(1, s + cnt) in
   let w6 = put_end(0) in
   sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6) < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn gc_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_st(1) == 1) ? (let w = put_st(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 6 && is_fund(1) == 1) ?
    ((parse_i64_ok(2) == 1 && parse_i64_ok(3) == 1 && parse_i64_ok(4) == 1 && parse_i64_ok(5) == 1) ?
      do_fund(parse_i64_val(2), parse_i64_val(3), parse_i64_val(4), parse_i64_val(5)) : sys_exit(2)) :
   ((argc == 4 && is_smsg(1) == 1) ?
     ((parse_i64_ok(2) == 1 && parse_i64_ok(3) == 1) ?
       do_smsg(parse_i64_val(2), parse_i64_val(3)) : sys_exit(2)) :
    ((argc == 7 && is_dlv(1) == 1) ?
      ((parse_i64_ok(2) == 1 && parse_i64_ok(3) == 1 && parse_i64_ok(4) == 1 && parse_i64_ok(5) == 1 && parse_i64_ok(6) == 1) ?
        do_dlv(parse_i64_val(2), parse_i64_val(3), parse_i64_val(4), parse_i64_val(5), parse_i64_val(6)) : sys_exit(2)) :
     sys_exit(2))));
