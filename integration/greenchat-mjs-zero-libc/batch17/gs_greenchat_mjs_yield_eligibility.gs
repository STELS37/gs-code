// Pure-GS W1 multi-mode CLI: batch17/gs_greenchat_mjs_yield_eligibility.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch17/gs_greenchat_mjs_yield_eligibility.c
// Modes:
//   --selftest         -> exit 0 if 5/5 checks pass (else 1)
//   --eval <12 ints>   -> exit blocker mask (0=eligible, 1..254=mask, 255=mask>=255)
//   invalid argc/mode  -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_eval_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 101) == 1 &&
  eq_b(ai, 3, 118) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 108) == 1 &&
  eq_b(ai, 6, 0) == 1 ? 1 : 0;

fn parse_u64_5(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  c0 == 45 ? -1 :
  is_dig(c0) == 0 ? 0 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? 0 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? 0 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? 0 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? 0 : v3 * 10 + (c4 - 48)))));

fn yield_elig_mask(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int,
                   a6:int, a7:int, a8:int, a9:int, a10:int, a11:int) -> int =
  a0 == 0 ? 1 :
  a1 == 0 ? 2 :
  (a4 >= 0 && a4 <= a3) ? 2 :
  (a5 < 0 || ((a11 / 64) % 2) == 0) ? 4 :
  (a2 == 0 ? 8 : 0) +
  (a5 < a3 ? 16 : 0) +
  ((a4 >= 0 && a5 >= a4) ? 32 : 0) +
  (a6 == 0 ? 64 : 0) +
  (a7 == 0 ? 128 : (a7 == 1 ? 256 : 0)) +
  (a8 == 0 ? 512 : 0) +
  (a9 == 0 ? 1024 : 0) +
  (a10 == 0 ? 2048 : 0) +
  (((a11 % 2) == 1 && ((a11 / 2) % 2) == 0) ? 4096 : 0) +
  ((((a11 / 4) % 2) == 1 && ((a11 / 8) % 2) == 0) ? 8192 : 0) +
  ((((a11 / 16) % 2) == 1 && ((a11 / 32) % 2) == 0) ? 16384 : 0);

fn run_selftest(x:int) -> int =
  let c1 = yield_elig_mask(1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 127) == 0 ? 1 : 0 in
  let c2 = yield_elig_mask(0, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 127) == 1 ? 1 : 0 in
  let c3 = yield_elig_mask(1, 1, 1, 1000, 500, 1500, 1, 2, 1, 1, 1, 127) == 2 ? 1 : 0 in
  let c4 = yield_elig_mask(1, 1, 1, 1000, 2000, 2000, 1, 2, 1, 1, 1, 127) == 32 ? 1 : 0 in
  let c5 = yield_elig_mask(1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 64) == 0 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 == 5 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let ef = ac == 14 ? is_eval_flag(1) : 0 in
  let a0 = ef == 1 ? parse_u64_5(2) : 0 in
  let a1 = ef == 1 ? parse_u64_5(3) : 0 in
  let a2 = ef == 1 ? parse_u64_5(4) : 0 in
  let a3 = ef == 1 ? parse_u64_5(5) : 0 in
  let a4 = ef == 1 ? parse_u64_5(6) : 0 in
  let a5 = ef == 1 ? parse_u64_5(7) : 0 in
  let a6 = ef == 1 ? parse_u64_5(8) : 0 in
  let a7 = ef == 1 ? parse_u64_5(9) : 0 in
  let a8 = ef == 1 ? parse_u64_5(10) : 0 in
  let a9 = ef == 1 ? parse_u64_5(11) : 0 in
  let a10 = ef == 1 ? parse_u64_5(12) : 0 in
  let a11 = ef == 1 ? parse_u64_5(13) : 0 in
  let m = ef == 1 ? yield_elig_mask(a0, a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11) : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) : (ef == 1 ? (m > 255 ? 255 : m) : 2)));
