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
  let w0 = put_u56(1, 19512342563866948, 7) in
  let w1 = put_u56(1, 21468322612990805, 7) in
  let w2 = put_u56(1, 22585430520452166, 7) in
  let w3 = put_u56(1, 9062386268066625, 7) in
  let w4 = put_u56(1, 2867776713212230, 7) in
  w0 + w1 + w2 + w3 + w4;

effect(write)
fn put_io_ok(d:int) -> int =
  let w0 = put_u56(1, 13859667522309961, 7) in
  let w1 = put_u56(1, 10, 1) in
  w0 + w1;

effect(write)
fn put_io_bad(d:int) -> int =
  let w0 = put_u56(2, 18387447631007561, 7) in
  let w1 = put_u56(2, 17245038187596876, 7) in
  let w2 = put_u56(2, 2609, 2) in
  w0 + w1 + w2;

effect(write)
fn put_j_m1(d:int) -> int =
  let w0 = put_u56(1, 9681631248720507, 7) in
  let w1 = put_u56(1, 31073780849975866, 7) in
  let w2 = put_u56(1, 28478972030248292, 7) in
  let w3 = put_u56(1, 28554512284545133, 7) in
  let w4 = put_u56(1, 28748020575466357, 7) in
  let w5 = put_u56(1, 30227092422290529, 7) in
  let w6 = put_u56(1, 14882, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

effect(write)
fn put_j_m0(d:int) -> int =
  let w0 = put_u56(1, 9681631248720507, 7) in
  let w1 = put_u56(1, 9689362290057786, 7) in
  let w2 = put_u56(1, 27703760463995436, 7) in
  let w3 = put_u56(1, 249685566305, 5) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_j_chk(d:int) -> int =
  let w0 = put_u56(1, 30227109702214188, 7) in
  let w1 = put_u56(1, 975332453, 4) in
  w0 + w1;

effect(write)
fn put_j_reu(d:int) -> int =
  let w0 = put_u56(1, 28555920698122796, 7) in
  let w1 = put_u56(1, 3809892, 3) in
  w0 + w1;

effect(write)
fn put_j_zer(d:int) -> int =
  let w0 = put_u56(1, 26862659906970156, 7) in
  let w1 = put_u56(1, 16363363243549043, 7) in
  w0 + w1;

effect(write)
fn put_j_end(d:int) -> int =
  put_u56(1, 2685, 2);

fn is_st(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_sim(ai:int) -> int =
  ((eq_u56(ai, 0, 469920591149, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_chk(ai:int) -> int =
  ((eq_u56(ai, 0, 30227109702217005, 7) == 1) && (eq_u56(ai, 7, 7301421, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_h1(ai:int) -> int =
  ((eq_u56(ai, 0, 30515048537482610, 7) == 1) && (eq_u56(ai, 7, 101, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn is_h2(ai:int) -> int =
  ((eq_u56(ai, 0, 29687112004299110, 7) == 1) && (eq_u56(ai, 7, 7566451, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_h3(ai:int) -> int =
  ((eq_u56(ai, 0, 31371692667464036, 7) == 1) && (eq_u56(ai, 7, 32777994125015410, 7) == 1) && (eq_u56(ai, 14, 115, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;

fn is_h4(ai:int) -> int =
  ((eq_u56(ai, 0, 28554769093387623, 7) == 1) && (eq_u56(ai, 7, 32481125887603811, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;

fn is_h5(ai:int) -> int =
  ((eq_u56(ai, 0, 32203889807811954, 7) == 1) && (eq_u56(ai, 7, 133532403131237, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;

fn is_h6(ai:int) -> int =
  ((eq_u56(ai, 0, 32758232780989810, 7) == 1) && (eq_u56(ai, 7, 104, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn is_h7(ai:int) -> int =
  ((eq_u56(ai, 0, 32213995313456487, 7) == 1) && (eq_u56(ai, 7, 28554769093389925, 7) == 1) && (eq_u56(ai, 14, 521610949731, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;

fn is_h8(ai:int) -> int =
  ((eq_u56(ai, 0, 29685088538355047, 7) == 1) && (eq_u56(ai, 7, 32772479205142386, 7) == 1) && (eq_u56(ai, 14, 30507468005204310, 7) == 1) && (eq_u56(ai, 21, 101, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
// Strict unsigned decimal <= 9007199254740991. st: (val << 2) | (ok << 1) | eof
fn pu_step(idx:int, p:int, st:int) -> int =
  (st & 1) == 1 ? st :
  (let c = cli_argv_byte(idx, p) in
   c == 0 ? (st | 1) :
   (let ok = (st >> 1) & 1 in
    let val = st >> 2 in
    (ok == 0 || c < 48 || c > 57) ? 1 :
    (let d = c - 48 in
     val > ((9007199254740991 - d) / 10) ? 1 :
     (((val * 10 + d) << 2) | 2))));
fn pu4(idx:int, p:int, st:int) -> int = pu_step(idx, p+3, pu_step(idx, p+2, pu_step(idx, p+1, pu_step(idx, p, st))));
fn pu16(idx:int, p:int, st:int) -> int = pu4(idx, p+12, pu4(idx, p+8, pu4(idx, p+4, pu4(idx, p, st))));
fn pu_parse(idx:int) -> int =
  cli_argv_byte(idx, 0) == 0 ? 0 :
  (let st = pu16(idx, 16, pu16(idx, 0, 2)) in ((st & 3) == 3) ? st : 0);
fn pu_ok(idx:int) -> int = ((pu_parse(idx) & 3) == 3) ? 1 : 0;
fn pu_val(idx:int) -> int = pu_parse(idx) >> 2;

fn is_hook(idx:int) -> int =
  (is_h1(idx) == 1 || is_h2(idx) == 1 || is_h3(idx) == 1 || is_h4(idx) == 1 ||
   is_h5(idx) == 1 || is_h6(idx) == 1 || is_h7(idx) == 1 || is_h8(idx) == 1) ? 1 : 0;

effect(write, exit_group)
fn do_sim(tot:int, elig_raw:int, dirty:int, comp:int) -> int =
  let elig = elig_raw > tot ? tot : elig_raw in
  let rmode = (elig > 0 && dirty == 0) ? 1 : 0 in
  let fb = (elig > 0 && dirty > 0) ? 1 : 0 in
  let chk = rmode == 1 ? (tot - elig) : tot in
  let reu = rmode == 1 ? elig : 0 in
  let zs = comp == 0 ? 0 : (dirty <= tot ? (tot - dirty) : 0) in
  let w0 = rmode == 1 ? put_j_m1(0) : put_j_m0(0) in
  let w1 = put_i64_raw(1, fb) in
  let w2 = put_j_chk(0) in
  let w3 = put_i64_raw(1, chk) in
  let w4 = put_j_reu(0) in
  let w5 = put_i64_raw(1, reu) in
  let w6 = put_j_zer(0) in
  let w7 = put_i64_raw(1, zs) in
  let w8 = put_j_end(0) in
  sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn dr_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_st(1) == 1) ? (let w = put_st(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 6 && is_sim(1) == 1) ?
    ((pu_ok(2) == 1 && pu_ok(3) == 1 && pu_ok(4) == 1 && pu_ok(5) == 1) ?
      do_sim(pu_val(2), pu_val(3), pu_val(4), pu_val(5)) : sys_exit(2)) :
   ((argc == 3 && is_chk(1) == 1) ?
     (is_hook(2) == 1 ? (let w = put_io_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let w = put_io_bad(0) in sys_exit(w < (0 - 1000000) ? 99 : 201))) :
    sys_exit(2)));
