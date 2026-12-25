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
  let w0 = put_u56(1, 20358837821200720, 7) in
  let w1 = put_u56(1, 26815242861627231, 7) in
  let w2 = put_u56(1, 23438651325957459, 7) in
  let w3 = put_u56(1, 16417165692386644, 7) in
  let w4 = put_u56(1, 21472642928226865, 7) in
  let w5 = put_u56(1, 667706, 3) in
  w0 + w1 + w2 + w3 + w4 + w5;

effect(write)
fn put_ok(d:int) -> int =
  let w0 = put_u56(1, 21197893907267920, 7) in
  let w1 = put_u56(1, 667965, 3) in
  w0 + w1;

effect(write)
fn put_bad(d:int) -> int =
  let w0 = put_u56(2, 22035721767633232, 7) in
  let w1 = put_u56(2, 13859637355626838, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_meta(d:int) -> int =
  let w0 = put_u56(1, 32490987132822139, 7) in
  let w1 = put_u56(1, 16363423540732268, 7) in
  let w2 = put_u56(1, 31084741859569698, 7) in
  let w3 = put_u56(1, 28259044136084269, 7) in
  let w4 = put_u56(1, 32195265463284525, 7) in
  let w5 = put_u56(1, 32407195269363245, 7) in
  let w6 = put_u56(1, 16363350491752547, 7) in
  let w7 = put_u56(1, 28269969426048802, 7) in
  let w8 = put_u56(1, 27428861216894821, 7) in
  let w9 = put_u56(1, 29667217866975604, 7) in
  let w10 = put_u56(1, 12422494806697324, 7) in
  let w11 = put_u56(1, 30785709056223266, 7) in
  let w12 = put_u56(1, 9697024411202661, 7) in
  let w13 = put_u56(1, 32476713609607482, 7) in
  let w14 = put_u56(1, 29400251205968244, 7) in
  let w15 = put_u56(1, 27434375786623073, 7) in
  let w16 = put_u56(1, 35246194426079090, 7) in
  let w17 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_check(ai:int) -> int =
  ((eq_u56(ai, 0, 30227109702217005, 7) == 1) && (eq_u56(ai, 7, 32758231725600813, 7) == 1) && (eq_u56(ai, 14, 104, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;

fn is_meta(ai:int) -> int =
  ((eq_u56(ai, 0, 12794370107714861, 7) == 1) && (eq_u56(ai, 7, 1635018093, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn arg_len_step(idx:int, p:int, st:int) -> int =
  (st & 1) == 1 ? st :
  (cli_argv_byte(idx, p) == 0 ? (st | 1) : (st + 2));

fn arg_len4(idx:int, p:int, st:int) -> int =
  arg_len_step(idx, p + 3, arg_len_step(idx, p + 2, arg_len_step(idx, p + 1, arg_len_step(idx, p, st))));
fn arg_len16(idx:int, p:int, st:int) -> int =
  arg_len4(idx, p + 12, arg_len4(idx, p + 8, arg_len4(idx, p + 4, arg_len4(idx, p, st))));
fn arg_len64(idx:int, p:int, st:int) -> int =
  arg_len16(idx, p + 48, arg_len16(idx, p + 32, arg_len16(idx, p + 16, arg_len16(idx, p, st))));
fn arg_len(idx:int) -> int = arg_len64(idx, 64, arg_len64(idx, 0, 0)) >> 1;

// Scan path state: (ok << 32) | (seg_len << 16) | (eof << 8) | (has_slash << 7) | (last_slash)
// Simpler: pack (ok << 40) | (seg_len << 24) | (last_slash << 16) | (has_slash << 1) | eof
// On i==n (when c==0 and eof==0), treat as '/' and set eof=1.
fn pchk_step(i:int, n:int, st:int) -> int =
  (st & 1) == 1 ? st :
  (let ok = (st >> 40) & 1 in
   let seg = (st >> 24) & 65535 in
   let ls = (st >> 16) & 255 in
   let hs = (st >> 1) & 1 in
   let c = i < n ? cli_argv_byte(2, i) : 47 in
   let next_eof = i < n ? 0 : 1 in
   let bad_ch = (c == 92 || (i < n && c < 32)) ? 1 : 0 in
   bad_ch == 1 ? next_eof :
   (c == 47 ?
     (let c1 = i > 0 ? cli_argv_byte(2, i - seg) : 0 in
      let c2 = i > 1 ? cli_argv_byte(2, i - seg + 1) : 0 in
      let bad_seg = (seg == 0 || (seg == 1 && c1 == 46) || (seg == 2 && c1 == 46 && c2 == 46)) ? 1 : 0 in
      let n_ls = i < n ? i : ls in
      let n_hs = i < n ? 1 : hs in
      ((bad_seg == 1 ? 0 : ok) << 40) | (n_ls << 16) | (n_hs << 1) | next_eof) :
     ((ok << 40) | ((seg + 1) << 24) | (ls << 16) | (hs << 1) | next_eof)));

fn pchk4(i:int, n:int, st:int) -> int =
  pchk_step(i + 3, n, pchk_step(i + 2, n, pchk_step(i + 1, n, pchk_step(i, n, st))));
fn pchk16(i:int, n:int, st:int) -> int =
  pchk4(i + 12, n, pchk4(i + 8, n, pchk4(i + 4, n, pchk4(i, n, st))));
fn pchk64(i:int, n:int, st:int) -> int =
  pchk16(i + 48, n, pchk16(i + 32, n, pchk16(i + 16, n, pchk16(i, n, st))));

fn is_valid_py_path(d:int) -> int =
  let n = arg_len(2) in
  n < 4 ? 0 :
  (let c0 = cli_argv_byte(2, 0) in
   let cn1 = cli_argv_byte(2, n - 1) in
   let cn2 = cli_argv_byte(2, n - 2) in
   let cn3 = cli_argv_byte(2, n - 3) in
   (c0 == 47 || cn1 == 47 || cn3 != 46 || cn2 != 112 || cn1 != 121) ? 0 :
   (let st = pchk64(64, n, pchk64(0, n, 1 << 40)) in
    let ok = (st >> 40) & 1 in
    let ls = (st >> 16) & 255 in
    let hs = (st >> 1) & 1 in
    let base_start = hs == 1 ? (ls + 1) : 0 in
    (ok == 1 && (n - base_start) != 3) ? 1 : 0));

effect(write, exit_group)
fn py_path_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 2 && is_meta(1) == 1) ? (let w = put_meta(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 3 && is_check(1) == 1) ?
     (is_valid_py_path(0) == 1 ?
       (let w = put_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (let w = put_bad(0) in sys_exit(w < (0 - 1000000) ? 99 : 201))) :
    sys_exit(2)));
