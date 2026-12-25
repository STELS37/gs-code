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
fn put_ok(d:int) -> int =
  put_u56(1, 674639, 3);

effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 18387499622748741, 7) in
  let w1 = put_u56(2, 673095, 3) in
  w0 + w1;

effect(write)
fn put_no_tx(d:int) -> int =
  let w0 = put_u56(2, 26827320812786245, 7) in
  let w1 = put_u56(2, 677972, 3) in
  w0 + w1;

effect(write)
fn put_bad_chain(d:int) -> int =
  let w0 = put_u56(2, 24292925035926085, 7) in
  let w1 = put_u56(2, 20340274769775681, 7) in
  let w2 = put_u56(2, 172902721, 4) in
  w0 + w1 + w2;

effect(write)
fn put_bad_range(d:int) -> int =
  let w0 = put_u56(2, 24292925035926085, 7) in
  let w1 = put_u56(2, 18386442607217729, 7) in
  let w2 = put_u56(2, 172312398, 4) in
  w0 + w1 + w2;

effect(write)
fn put_bad_hash(d:int) -> int =
  let w0 = put_u56(2, 24292925035926085, 7) in
  let w1 = put_u56(2, 18375447490939969, 7) in
  let w2 = put_u56(2, 673875, 3) in
  w0 + w1 + w2;

effect(write)
fn put_bad_now(d:int) -> int =
  let w0 = put_u56(2, 24292925035926085, 7) in
  let w1 = put_u56(2, 22322694234655809, 7) in
  let w2 = put_u56(2, 2647, 2) in
  w0 + w1 + w2;

effect(write)
fn put_stale(d:int) -> int =
  let w0 = put_u56(2, 18388590544441925, 7) in
  let w1 = put_u56(2, 22323738114475340, 7) in
  let w2 = put_u56(2, 2630, 2) in
  w0 + w1 + w2;

fn is_val(ai:int) -> int =
  ((eq_u56(ai, 0, 32758181191770486, 7) == 1) && (eq_u56(ai, 7, 101, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn is_guard(ai:int) -> int =
  ((eq_u56(ai, 0, 431415719271, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_lohex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

// Strict safe u64 (no sign, <= 9007199254740991). st: (val << 2) | (ok << 1) | eof
fn su_step(idx:int, p:int, st:int) -> int =
  (st & 1) == 1 ? st :
  (let c = cli_argv_byte(idx, p) in
   c == 0 ? (st | 1) :
   (let ok = (st >> 1) & 1 in
    let val = st >> 2 in
    (ok == 0 || is_dig(c) == 0) ? 1 :
    (let d = c - 48 in
     val > ((9007199254740991 - d) / 10) ? 1 :
     (((val * 10 + d) << 2) | 2))));
fn su4(idx:int, p:int, st:int) -> int = su_step(idx, p+3, su_step(idx, p+2, su_step(idx, p+1, su_step(idx, p, st))));
fn su16(idx:int, p:int, st:int) -> int = su4(idx, p+12, su4(idx, p+8, su4(idx, p+4, su4(idx, p, st))));
fn su_parse(idx:int) -> int =
  cli_argv_byte(idx, 0) == 0 ? 0 :
  (let st = su16(idx, 16, su16(idx, 0, 2)) in
   ((st & 3) == 3) ? st : 0);
fn su_ok(idx:int) -> int = ((su_parse(idx) & 3) == 3) ? 1 : 0;
fn su_val(idx:int) -> int = su_parse(idx) >> 2;

fn dig1_ok(idx:int, p:int) -> int =
  let c = cli_argv_byte(idx, p) in c == 0 ? 2 : (is_dig(c) == 1 ? 1 : 0);
fn chain_dig_step(idx:int, p:int, st:int) -> int =
  // st: (ok << 2) | (eof << 1) | saw_dig
  ((st >> 1) & 1) == 1 ? st :
  (let r = dig1_ok(idx, p) in
   r == 2 ? (st | 2) : (r == 0 ? 2 : 5));
fn chain_dig4(idx:int, p:int, st:int) -> int =
  chain_dig_step(idx, p+3, chain_dig_step(idx, p+2, chain_dig_step(idx, p+1, chain_dig_step(idx, p, st))));
fn chain_ok(idx:int) -> int =
  (cli_argv_byte(idx, 0) != 101 || cli_argv_byte(idx, 1) != 118 || cli_argv_byte(idx, 2) != 109 || cli_argv_byte(idx, 3) != 58) ? 0 :
  ((cli_argv_byte(idx, 4) == 101 && cli_argv_byte(idx, 5) == 116 && cli_argv_byte(idx, 6) == 104 && cli_argv_byte(idx, 7) == 0) ? 1 :
   (let st = chain_dig4(idx, 12, chain_dig4(idx, 8, chain_dig4(idx, 4, 4))) in
    (((st >> 2) & 1) == 1 && (st & 1) == 1 && (((st >> 1) & 1) == 1 || cli_argv_byte(idx, 16) == 0)) ? 1 : 0));

fn hex4(idx:int, p:int) -> int =
  is_lohex(cli_argv_byte(idx, p)) * is_lohex(cli_argv_byte(idx, p+1)) *
  is_lohex(cli_argv_byte(idx, p+2)) * is_lohex(cli_argv_byte(idx, p+3));
fn hex16(idx:int, p:int) -> int = hex4(idx, p) * hex4(idx, p+4) * hex4(idx, p+8) * hex4(idx, p+12);
fn hash_ok(idx:int) -> int =
  (cli_argv_byte(idx, 0) == 48 && cli_argv_byte(idx, 1) == 120 &&
   hex16(idx, 2) == 1 && hex16(idx, 18) == 1 && hex16(idx, 34) == 1 && hex16(idx, 50) == 1 &&
   cli_argv_byte(idx, 66) == 0) ? 1 : 0;

fn heq4(a:int, b:int, p:int) -> int =
  (cli_argv_byte(a, p) == cli_argv_byte(b, p) && cli_argv_byte(a, p+1) == cli_argv_byte(b, p+1) &&
   cli_argv_byte(a, p+2) == cli_argv_byte(b, p+2) && cli_argv_byte(a, p+3) == cli_argv_byte(b, p+3)) ? 1 : 0;
fn heq16(a:int, b:int, p:int) -> int =
  (heq4(a, b, p) == 1 && heq4(a, b, p+4) == 1 && heq4(a, b, p+8) == 1 && heq4(a, b, p+12) == 1) ? 1 : 0;
fn hash_eq(a:int, b:int) -> int =
  (heq16(a, b, 2) == 1 && heq16(a, b, 18) == 1 && heq16(a, b, 34) == 1 && heq16(a, b, 50) == 1) ? 1 : 0;

fn val_common_rc(d:int) -> int =
  (su_ok(2) == 0 || su_val(2) != 1) ? 10 :
  (chain_ok(3) == 0 ? 11 :
   ((su_ok(4) == 0 || su_ok(5) == 0 || su_val(5) <= su_val(4)) ? 12 :
    (hash_ok(6) == 0 ? 13 :
     (su_ok(7) == 0 ? 14 : 0))));

effect(write, exit_group)
fn emit_rc(rc:int) -> int =
  rc == 10 ? (let w = put_no_tx(0) in sys_exit(w < (0 - 1000000) ? 99 : 10)) :
  (rc == 11 ? (let w = put_bad_chain(0) in sys_exit(w < (0 - 1000000) ? 99 : 11)) :
   (rc == 12 ? (let w = put_bad_range(0) in sys_exit(w < (0 - 1000000) ? 99 : 12)) :
    (rc == 13 ? (let w = put_bad_hash(0) in sys_exit(w < (0 - 1000000) ? 99 : 13)) :
     (let w = put_bad_now(0) in sys_exit(w < (0 - 1000000) ? 99 : 14)))));

effect(write, exit_group)
fn cmd_validate(d:int) -> int =
  let rc = val_common_rc(0) in
  rc != 0 ? emit_rc(rc) : (let w = put_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_guard(d:int) -> int =
  let rc = val_common_rc(0) in
  rc != 0 ? emit_rc(rc) :
  ((su_ok(8) == 0 || hash_ok(9) == 0 || su_ok(10) == 0) ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (let nb = su_val(5) in
    let nv = su_val(7) in
    let on = su_val(8) in
    let ov = su_val(10) in
    let newer = ((nb > on && nv >= ov) || (nb == on && (nv > ov || (nv == ov && hash_eq(6, 9) == 1)))) ? 1 : 0 in
    newer == 1 ? (let w = put_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_stale(0) in sys_exit(w < (0 - 1000000) ? 99 : 15))));

effect(write, exit_group)
fn tip_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 8 && is_val(1) == 1) ? cmd_validate(0) :
  ((argc == 11 && is_guard(1) == 1) ? cmd_guard(0) :
   (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)));
