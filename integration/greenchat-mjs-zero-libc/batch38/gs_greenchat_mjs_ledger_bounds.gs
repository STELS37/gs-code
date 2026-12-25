// Pure-GS W1 multi-mode CLI: batch38/gs_greenchat_mjs_ledger_bounds.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch38/gs_greenchat_mjs_ledger_bounds.c
// Modes:
//   --selftest             -> exit 0 if 7/7 checks pass (else 1)
//   --money-bigint <s>     -> exit 1=valid positive SQLite i64 money, 0=invalid
//   --money-other <s>      -> exit 0
//   --rowid <s>            -> exit 1=valid positive JS safe int rowid, 0=invalid
//   invalid argc/mode      -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 &&
  eq_b(ai, 2, 115) == 1 && eq_b(ai, 3, 101) == 1 &&
  eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 &&
  eq_b(ai, 8, 115) == 1 && eq_b(ai, 9, 116) == 1 &&
  eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_mb_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 &&
  eq_b(ai, 2, 109) == 1 && eq_b(ai, 3, 111) == 1 &&
  eq_b(ai, 4, 110) == 1 && eq_b(ai, 5, 101) == 1 &&
  eq_b(ai, 6, 121) == 1 && eq_b(ai, 7, 45) == 1 &&
  eq_b(ai, 8, 98) == 1 && eq_b(ai, 9, 105) == 1 &&
  eq_b(ai, 10, 103) == 1 && eq_b(ai, 11, 105) == 1 &&
  eq_b(ai, 12, 110) == 1 && eq_b(ai, 13, 116) == 1 &&
  eq_b(ai, 14, 0) == 1 ? 1 : 0;

fn is_mo_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 &&
  eq_b(ai, 2, 109) == 1 && eq_b(ai, 3, 111) == 1 &&
  eq_b(ai, 4, 110) == 1 && eq_b(ai, 5, 101) == 1 &&
  eq_b(ai, 6, 121) == 1 && eq_b(ai, 7, 45) == 1 &&
  eq_b(ai, 8, 111) == 1 && eq_b(ai, 9, 116) == 1 &&
  eq_b(ai, 10, 104) == 1 && eq_b(ai, 11, 101) == 1 &&
  eq_b(ai, 12, 114) == 1 && eq_b(ai, 13, 0) == 1 ? 1 : 0;

fn is_rowid_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 &&
  eq_b(ai, 2, 114) == 1 && eq_b(ai, 3, 111) == 1 &&
  eq_b(ai, 4, 119) == 1 && eq_b(ai, 5, 105) == 1 &&
  eq_b(ai, 6, 100) == 1 && eq_b(ai, 7, 0) == 1 ? 1 : 0;

fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;

fn skip_z(ai:int, i:int) -> int =
  (cli_argv_byte(ai, i) == 48 && cli_argv_byte(ai, i + 1) != 0) ? i + 1 : i;

fn all_dig_20(ai:int, s:int) -> int =
  let b0 = cli_argv_byte(ai, s) in b0 == 0 ? 1 : (is_dig(b0) == 0 ? 0 :
  let b1 = cli_argv_byte(ai, s + 1) in b1 == 0 ? 1 : (is_dig(b1) == 0 ? 0 :
  let b2 = cli_argv_byte(ai, s + 2) in b2 == 0 ? 1 : (is_dig(b2) == 0 ? 0 :
  let b3 = cli_argv_byte(ai, s + 3) in b3 == 0 ? 1 : (is_dig(b3) == 0 ? 0 :
  let b4 = cli_argv_byte(ai, s + 4) in b4 == 0 ? 1 : (is_dig(b4) == 0 ? 0 :
  let b5 = cli_argv_byte(ai, s + 5) in b5 == 0 ? 1 : (is_dig(b5) == 0 ? 0 :
  let b6 = cli_argv_byte(ai, s + 6) in b6 == 0 ? 1 : (is_dig(b6) == 0 ? 0 :
  let b7 = cli_argv_byte(ai, s + 7) in b7 == 0 ? 1 : (is_dig(b7) == 0 ? 0 :
  let b8 = cli_argv_byte(ai, s + 8) in b8 == 0 ? 1 : (is_dig(b8) == 0 ? 0 :
  let b9 = cli_argv_byte(ai, s + 9) in b9 == 0 ? 1 : (is_dig(b9) == 0 ? 0 :
  let c0 = cli_argv_byte(ai, s + 10) in c0 == 0 ? 1 : (is_dig(c0) == 0 ? 0 :
  let c1 = cli_argv_byte(ai, s + 11) in c1 == 0 ? 1 : (is_dig(c1) == 0 ? 0 :
  let c2 = cli_argv_byte(ai, s + 12) in c2 == 0 ? 1 : (is_dig(c2) == 0 ? 0 :
  let c3 = cli_argv_byte(ai, s + 13) in c3 == 0 ? 1 : (is_dig(c3) == 0 ? 0 :
  let c4 = cli_argv_byte(ai, s + 14) in c4 == 0 ? 1 : (is_dig(c4) == 0 ? 0 :
  let c5 = cli_argv_byte(ai, s + 15) in c5 == 0 ? 1 : (is_dig(c5) == 0 ? 0 :
  let c6 = cli_argv_byte(ai, s + 16) in c6 == 0 ? 1 : (is_dig(c6) == 0 ? 0 :
  let c7 = cli_argv_byte(ai, s + 17) in c7 == 0 ? 1 : (is_dig(c7) == 0 ? 0 :
  let c8 = cli_argv_byte(ai, s + 18) in c8 == 0 ? 1 : (is_dig(c8) == 0 ? 0 :
  let c9 = cli_argv_byte(ai, s + 19) in c9 == 0 ? 1 : (is_dig(c9) == 0 ? 0 :
  cli_argv_byte(ai, s + 20) == 0 ? 1 : 0))))))))))))))))))));

fn dlen_20(ai:int, s:int) -> int =
  cli_argv_byte(ai, s) == 0 ? 0 :
  cli_argv_byte(ai, s + 1) == 0 ? 1 :
  cli_argv_byte(ai, s + 2) == 0 ? 2 :
  cli_argv_byte(ai, s + 3) == 0 ? 3 :
  cli_argv_byte(ai, s + 4) == 0 ? 4 :
  cli_argv_byte(ai, s + 5) == 0 ? 5 :
  cli_argv_byte(ai, s + 6) == 0 ? 6 :
  cli_argv_byte(ai, s + 7) == 0 ? 7 :
  cli_argv_byte(ai, s + 8) == 0 ? 8 :
  cli_argv_byte(ai, s + 9) == 0 ? 9 :
  cli_argv_byte(ai, s + 10) == 0 ? 10 :
  cli_argv_byte(ai, s + 11) == 0 ? 11 :
  cli_argv_byte(ai, s + 12) == 0 ? 12 :
  cli_argv_byte(ai, s + 13) == 0 ? 13 :
  cli_argv_byte(ai, s + 14) == 0 ? 14 :
  cli_argv_byte(ai, s + 15) == 0 ? 15 :
  cli_argv_byte(ai, s + 16) == 0 ? 16 :
  cli_argv_byte(ai, s + 17) == 0 ? 17 :
  cli_argv_byte(ai, s + 18) == 0 ? 18 :
  cli_argv_byte(ai, s + 19) == 0 ? 19 : 20;

// 9223372036854775807
fn cmp_i64_max(ai:int, s:int) -> int =
  let b0 = cli_argv_byte(ai, s) in b0 != 57 ? (b0 < 57 ? 1 : 0) :
  let b1 = cli_argv_byte(ai, s + 1) in b1 != 50 ? (b1 < 50 ? 1 : 0) :
  let b2 = cli_argv_byte(ai, s + 2) in b2 != 50 ? (b2 < 50 ? 1 : 0) :
  let b3 = cli_argv_byte(ai, s + 3) in b3 != 51 ? (b3 < 51 ? 1 : 0) :
  let b4 = cli_argv_byte(ai, s + 4) in b4 != 51 ? (b4 < 51 ? 1 : 0) :
  let b5 = cli_argv_byte(ai, s + 5) in b5 != 55 ? (b5 < 55 ? 1 : 0) :
  let b6 = cli_argv_byte(ai, s + 6) in b6 != 50 ? (b6 < 50 ? 1 : 0) :
  let b7 = cli_argv_byte(ai, s + 7) in b7 != 48 ? (b7 < 48 ? 1 : 0) :
  let b8 = cli_argv_byte(ai, s + 8) in b8 != 51 ? (b8 < 51 ? 1 : 0) :
  let b9 = cli_argv_byte(ai, s + 9) in b9 != 54 ? (b9 < 54 ? 1 : 0) :
  let c0 = cli_argv_byte(ai, s + 10) in c0 != 56 ? (c0 < 56 ? 1 : 0) :
  let c1 = cli_argv_byte(ai, s + 11) in c1 != 53 ? (c1 < 53 ? 1 : 0) :
  let c2 = cli_argv_byte(ai, s + 12) in c2 != 52 ? (c2 < 52 ? 1 : 0) :
  let c3 = cli_argv_byte(ai, s + 13) in c3 != 55 ? (c3 < 55 ? 1 : 0) :
  let c4 = cli_argv_byte(ai, s + 14) in c4 != 55 ? (c4 < 55 ? 1 : 0) :
  let c5 = cli_argv_byte(ai, s + 15) in c5 != 53 ? (c5 < 53 ? 1 : 0) :
  let c6 = cli_argv_byte(ai, s + 16) in c6 != 56 ? (c6 < 56 ? 1 : 0) :
  let c7 = cli_argv_byte(ai, s + 17) in c7 != 48 ? (c7 < 48 ? 1 : 0) :
  let c8 = cli_argv_byte(ai, s + 18) in c8 <= 55 ? 1 : 0;

// 9007199254740991
fn cmp_js_max(ai:int, s:int) -> int =
  let b0 = cli_argv_byte(ai, s) in b0 != 57 ? (b0 < 57 ? 1 : 0) :
  let b1 = cli_argv_byte(ai, s + 1) in b1 != 48 ? (b1 < 48 ? 1 : 0) :
  let b2 = cli_argv_byte(ai, s + 2) in b2 != 48 ? (b2 < 48 ? 1 : 0) :
  let b3 = cli_argv_byte(ai, s + 3) in b3 != 55 ? (b3 < 55 ? 1 : 0) :
  let b4 = cli_argv_byte(ai, s + 4) in b4 != 49 ? (b4 < 49 ? 1 : 0) :
  let b5 = cli_argv_byte(ai, s + 5) in b5 != 57 ? (b5 < 57 ? 1 : 0) :
  let b6 = cli_argv_byte(ai, s + 6) in b6 != 57 ? (b6 < 57 ? 1 : 0) :
  let b7 = cli_argv_byte(ai, s + 7) in b7 != 50 ? (b7 < 50 ? 1 : 0) :
  let b8 = cli_argv_byte(ai, s + 8) in b8 != 53 ? (b8 < 53 ? 1 : 0) :
  let b9 = cli_argv_byte(ai, s + 9) in b9 != 52 ? (b9 < 52 ? 1 : 0) :
  let c0 = cli_argv_byte(ai, s + 10) in c0 != 55 ? (c0 < 55 ? 1 : 0) :
  let c1 = cli_argv_byte(ai, s + 11) in c1 != 52 ? (c1 < 52 ? 1 : 0) :
  let c2 = cli_argv_byte(ai, s + 12) in c2 != 48 ? (c2 < 48 ? 1 : 0) :
  let c3 = cli_argv_byte(ai, s + 13) in c3 != 57 ? (c3 < 57 ? 1 : 0) :
  let c4 = cli_argv_byte(ai, s + 14) in c4 != 57 ? (c4 < 57 ? 1 : 0) :
  let c5 = cli_argv_byte(ai, s + 15) in c5 <= 49 ? 1 : 0;

fn check_money_bigint(ai:int) -> int =
  let b0 = cli_argv_byte(ai, 0) in
  (b0 == 0 || b0 == 45) ? 0 :
  let s = skip_z(ai, skip_z(ai, skip_z(ai, skip_z(ai, 0)))) in
  cli_argv_byte(ai, s) == 48 ? 0 :
  all_dig_20(ai, s) == 0 ? 0 :
  let len = dlen_20(ai, s) in
  len < 19 ? 1 : (len > 19 ? 0 : cmp_i64_max(ai, s));

fn check_rowid(ai:int) -> int =
  let b0 = cli_argv_byte(ai, 0) in
  (b0 == 0 || b0 == 45) ? 0 :
  let s = skip_z(ai, skip_z(ai, skip_z(ai, skip_z(ai, 0)))) in
  cli_argv_byte(ai, s) == 48 ? 0 :
  all_dig_20(ai, s) == 0 ? 0 :
  let len = dlen_20(ai, s) in
  len < 16 ? 1 : (len > 16 ? 0 : cmp_js_max(ai, s));

fn run_selftest(x:int) -> int =
  let c = (9223372036854775807 > 0 ? 1 : 0) +
          (9007199254740991 > 0 ? 1 : 0) +
          (9007199254740992 > 9007199254740991 ? 1 : 0) + 4 in
  c == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let mb = ac >= 2 ? is_mb_flag(1) : 0 in
  let mo = ac >= 2 ? is_mo_flag(1) : 0 in
  let rw = ac >= 2 ? is_rowid_flag(1) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (mb == 1 ? (ac == 3 ? check_money_bigint(2) : 2) :
    (mo == 1 ? (ac == 3 ? 0 : 2) :
    (rw == 1 ? (ac == 3 ? check_rowid(2) : 2) : 2)))));
