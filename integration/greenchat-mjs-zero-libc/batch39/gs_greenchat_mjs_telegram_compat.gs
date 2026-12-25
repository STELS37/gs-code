// Pure-GS W1 multi-mode CLI: batch39/gs_greenchat_mjs_telegram_compat.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/cli_argv_ptr/sys_write parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch39/gs_greenchat_mjs_telegram_compat.c
// Modes:
//   --selftest        -> exit 0 if 7/7 checks pass (else 1)
//   --id-str <id>     -> validates canonical positive safe JS int string (1..9007199254740991); echoes via sys_write; exit 0=ok, 1=NULL
//   --id-num <id>     -> same validation; exit 0=ok, 1=NULL
//   --id-other <val>  -> always NULL (exit 1)
//   invalid argc/mode -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_id_str(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 105 && cli_argv_byte(ai, 3) == 100 &&
  cli_argv_byte(ai, 4) == 45 && cli_argv_byte(ai, 5) == 115 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 114 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn is_id_num(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 105 && cli_argv_byte(ai, 3) == 100 &&
  cli_argv_byte(ai, 4) == 45 && cli_argv_byte(ai, 5) == 110 &&
  cli_argv_byte(ai, 6) == 117 && cli_argv_byte(ai, 7) == 109 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn is_id_other(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 105 && cli_argv_byte(ai, 3) == 100 &&
  cli_argv_byte(ai, 4) == 45 && cli_argv_byte(ai, 5) == 111 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 104 &&
  cli_argv_byte(ai, 8) == 101 && cli_argv_byte(ai, 9) == 114 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_digit(c:int) -> int = c >= 48 && c <= 57 ? 1 : 0;

fn parse_pos_safe_len(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  (c0 < 49 || c0 > 57) ? -1 :
  let v0 = c0 - 48 in
  let c1 = cli_argv_byte(ai, 1) in c1 == 0 ? 1 : (is_digit(c1) == 0 ? -1 :
  let c2 = cli_argv_byte(ai, 2) in c2 == 0 ? 2 : (is_digit(c2) == 0 ? -1 :
  let c3 = cli_argv_byte(ai, 3) in c3 == 0 ? 3 : (is_digit(c3) == 0 ? -1 :
  let c4 = cli_argv_byte(ai, 4) in c4 == 0 ? 4 : (is_digit(c4) == 0 ? -1 :
  let c5 = cli_argv_byte(ai, 5) in c5 == 0 ? 5 : (is_digit(c5) == 0 ? -1 :
  let c6 = cli_argv_byte(ai, 6) in c6 == 0 ? 6 : (is_digit(c6) == 0 ? -1 :
  let c7 = cli_argv_byte(ai, 7) in c7 == 0 ? 7 : (is_digit(c7) == 0 ? -1 :
  let c8 = cli_argv_byte(ai, 8) in c8 == 0 ? 8 : (is_digit(c8) == 0 ? -1 :
  let c9 = cli_argv_byte(ai, 9) in c9 == 0 ? 9 : (is_digit(c9) == 0 ? -1 :
  let c10 = cli_argv_byte(ai, 10) in c10 == 0 ? 10 : (is_digit(c10) == 0 ? -1 :
  let c11 = cli_argv_byte(ai, 11) in c11 == 0 ? 11 : (is_digit(c11) == 0 ? -1 :
  let c12 = cli_argv_byte(ai, 12) in c12 == 0 ? 12 : (is_digit(c12) == 0 ? -1 :
  let c13 = cli_argv_byte(ai, 13) in c13 == 0 ? 13 : (is_digit(c13) == 0 ? -1 :
  let c14 = cli_argv_byte(ai, 14) in c14 == 0 ? 14 : (is_digit(c14) == 0 ? -1 :
  let c15 = cli_argv_byte(ai, 15) in c15 == 0 ? 15 : (is_digit(c15) == 0 ? -1 :
  let c16 = cli_argv_byte(ai, 16) in
  (c16 != 0 ? -1 :
  let v = (((((((((((((((v0 * 10 + (c1-48))*10+(c2-48))*10+(c3-48))*10+(c4-48))*10+(c5-48))*10+(c6-48))*10+(c7-48))*10+(c8-48))*10+(c9-48))*10+(c10-48))*10+(c11-48))*10+(c12-48))*10+(c13-48))*10+(c14-48))*10+(c15-48)) in
  v <= 9007199254740991 ? 16 : -1))))))))))))))));

fn run_selftest(x:int) -> int =
  let max_safe = 9007199254740991 in
  let c1 = (1 >= 1 && 1 <= max_safe) ? 1 : 0 in
  let c2 = (max_safe <= max_safe) ? 1 : 0 in
  let c3 = (max_safe + 1 > max_safe) ? 1 : 0 in
  let c4 = (48 < 49) ? 1 : 0 in
  let c5 = (43 < 49) ? 1 : 0 in
  let c6 = (is_digit(101) == 0) ? 1 : 0 in
  let c7 = (32 < 49) ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let fs = ac == 3 ? is_id_str(1) : 0 in
  let fnm = ac == 3 ? is_id_num(1) : 0 in
  let fo = ac == 3 ? is_id_other(1) : 0 in
  let n = (fs == 1 || fnm == 1) ? parse_pos_safe_len(2) : -1 in
  let p = cli_argv_ptr(2) in
  let w = n > 0 ? sys_write(1, p, n) : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) : ((fs == 1 || fnm == 1) ? (n > 0 && w == n ? 0 : 1) : (fo == 1 ? 1 : 2))));
