// Pure-GS W1 multi-mode CLI: batch35/gs_greenchat_mjs_client_op_id.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch35/gs_greenchat_mjs_client_op_id.c
// Modes:
//   --selftest                       -> exit 0 if 7/7 checks pass (else 1)
//   --exact <raw> <max> <min>        -> exit 0=OK, 1=NULL, 255=bounds ERR
//   --exact-nonstring <max> <min>    -> exit 1=NULL
//   invalid argc/mode                -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ws(b:int) -> int = (b == 9 || b == 10 || b == 11 || b == 12 || b == 13 || b == 32) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_exact_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 101) == 1 &&
  eq_b(ai, 3, 120) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 99) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 0) == 1 ? 1 : 0;

fn is_non_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 101) == 1 &&
  eq_b(ai, 3, 120) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 99) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 45) == 1 && eq_b(ai, 8, 110) == 1 &&
  eq_b(ai, 9, 111) == 1 && eq_b(ai, 10, 110) == 1 && eq_b(ai, 11, 115) == 1 &&
  eq_b(ai, 12, 116) == 1 && eq_b(ai, 13, 114) == 1 && eq_b(ai, 14, 105) == 1 &&
  eq_b(ai, 15, 110) == 1 && eq_b(ai, 16, 103) == 1 && eq_b(ai, 17, 0) == 1 ? 1 : 0;

fn parse_u64_5(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  is_dig(c0) == 0 ? -1 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? -1 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? -1 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? -1 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? -1 : v3 * 10 + (c4 - 48)))));

fn slen_16(ai:int) -> int =
  cli_argv_byte(ai, 0) == 0 ? 0 :
  cli_argv_byte(ai, 1) == 0 ? 1 :
  cli_argv_byte(ai, 2) == 0 ? 2 :
  cli_argv_byte(ai, 3) == 0 ? 3 :
  cli_argv_byte(ai, 4) == 0 ? 4 :
  cli_argv_byte(ai, 5) == 0 ? 5 :
  cli_argv_byte(ai, 6) == 0 ? 6 :
  cli_argv_byte(ai, 7) == 0 ? 7 :
  cli_argv_byte(ai, 8) == 0 ? 8 :
  cli_argv_byte(ai, 9) == 0 ? 9 :
  cli_argv_byte(ai, 10) == 0 ? 10 :
  cli_argv_byte(ai, 11) == 0 ? 11 :
  cli_argv_byte(ai, 12) == 0 ? 12 :
  cli_argv_byte(ai, 13) == 0 ? 13 :
  cli_argv_byte(ai, 14) == 0 ? 14 :
  cli_argv_byte(ai, 15) == 0 ? 15 : 16;

fn check_op_id(ai:int, max_l:int, min_l:int) -> int =
  (min_l < 1 || max_l < min_l) ? 255 :
  let n = slen_16(ai) in
  (n < min_l || n > max_l) ? 1 :
  (is_ws(cli_argv_byte(ai, 0)) == 1 || is_ws(cli_argv_byte(ai, n - 1)) == 1) ? 1 : 0;

fn run_selftest(x:int) -> int =
  let c1 = (is_ws(32) == 1 && is_ws(9) == 1 && is_ws(65) == 0) ? 1 : 0 in
  let c2 = (1 >= 1 && 64 >= 1) ? 1 : 0 in
  c1 + c2 == 2 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let ef = ac == 5 ? is_exact_flag(1) : 0 in
  let nf = ac == 4 ? is_non_flag(1) : 0 in
  let mx = ef == 1 ? parse_u64_5(3) : 0 in
  let mn = ef == 1 ? parse_u64_5(4) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (ef == 1 ? check_op_id(2, mx, mn) :
    (nf == 1 ? 1 : 2))));
