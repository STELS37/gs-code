// Pure-GS W1 multi-mode CLI: batch12/gs_greenchat_mjs_yield_reward_shadow.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch12/gs_greenchat_mjs_yield_reward_shadow.c
// Modes:
//   --selftest             -> exit 0 if 4/4 checks pass (else 1)
//   --accrued <9 ints>     -> exit accrued mod 250 (255 if invalid_req)
//   --remainder <9 ints>   -> exit (remainder == 0 ? 0 : 1) (255 if invalid_req)
//   invalid argc/mode      -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_accrued_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 97 && cli_argv_byte(ai, 3) == 99 &&
  cli_argv_byte(ai, 4) == 99 && cli_argv_byte(ai, 5) == 114 &&
  cli_argv_byte(ai, 6) == 117 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 100 && cli_argv_byte(ai, 9) == 0 ? 1 : 0;

fn is_rem_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 114 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 109 && cli_argv_byte(ai, 5) == 97 &&
  cli_argv_byte(ai, 6) == 105 && cli_argv_byte(ai, 7) == 110 &&
  cli_argv_byte(ai, 8) == 100 && cli_argv_byte(ai, 9) == 101 &&
  cli_argv_byte(ai, 10) == 114 && cli_argv_byte(ai, 11) == 0 ? 1 : 0;

fn is_digit(c:int) -> int = c >= 48 && c <= 57 ? 1 : 0;

fn parse_u64_8(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  let c7 = cli_argv_byte(ai, 7) in
  let c8 = cli_argv_byte(ai, 8) in
  is_digit(c0) == 0 ? -1 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_digit(c1) == 0 ? -1 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_digit(c2) == 0 ? -1 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_digit(c3) == 0 ? -1 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_digit(c4) == 0 ? -1 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_digit(c5) == 0 ? -1 :
  let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_digit(c6) == 0 ? -1 :
  let v6 = v5 * 10 + (c6 - 48) in
  c7 == 0 ? v6 : (is_digit(c7) == 0 || c8 != 0 ? -1 :
  v6 * 10 + (c7 - 48))))))));

fn valid_req(r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int, r7:int, r8:int) -> int =
  (r0 < 0 || r0 > 31536000 || r1 < 0 || r1 > 20000 || r2 < 0 || r2 > 20000 || r3 < 0 || r3 > 5000000) ? 0 :
  (r4 < 0 || r4 > 31536000 || r5 < 0 || r5 > 20000 || r6 < 0 || r6 > 20000 || r7 < 0 || r7 > 5000000) ? 0 :
  (r8 < 0 || r8 > 100000000) ? 0 : 1;

fn accrued_reward(r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int, r7:int, r8:int) -> int =
  let d = 315360000000 in
  let ok = valid_req(r0, r1, r2, r3, r4, r5, r6, r7, r8) in
  let num1 = r3 * (r0 * (r1 + r2)) in
  let rew1 = num1 / d in
  let rem1 = num1 - rew1 * d in
  let num2 = rem1 + r7 * (r4 * (r5 + r6)) in
  let rew2 = num2 / d in
  ok == 0 ? -1 : r8 + rew1 + rew2;

fn rem_num(r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int, r7:int, r8:int) -> int =
  let d = 315360000000 in
  let ok = valid_req(r0, r1, r2, r3, r4, r5, r6, r7, r8) in
  let num1 = r3 * (r0 * (r1 + r2)) in
  let rem1 = num1 - (num1 / d) * d in
  let num2 = rem1 + r7 * (r4 * (r5 + r6)) in
  ok == 0 ? -1 : num2 - (num2 / d) * d;

fn run_selftest(x:int) -> int =
  let c1 = accrued_reward(31536000, 1000, 0, 100000, 0, 0, 0, 0, 0) == 10000 ? 1 : 0 in
  let c2 = rem_num(31536000, 1000, 0, 100000, 0, 0, 0, 0, 0) == 0 ? 1 : 0 in
  let c3 = accrued_reward(15768000, 1000, 0, 100000, 15768000, 1000, 0, 100000, 50) == 10050 ? 1 : 0 in
  let c4 = accrued_reward(-1, 0, 0, 0, 0, 0, 0, 0, 0) == -1 ? 1 : 0 in
  c1 + c2 + c3 + c4 == 4 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let af = ac == 11 ? is_accrued_flag(1) : 0 in
  let rf = ac == 11 ? is_rem_flag(1) : 0 in
  let a0 = (af == 1 || rf == 1) ? parse_u64_8(2) : 0 in
  let a1 = (af == 1 || rf == 1) ? parse_u64_8(3) : 0 in
  let a2 = (af == 1 || rf == 1) ? parse_u64_8(4) : 0 in
  let a3 = (af == 1 || rf == 1) ? parse_u64_8(5) : 0 in
  let a4 = (af == 1 || rf == 1) ? parse_u64_8(6) : 0 in
  let a5 = (af == 1 || rf == 1) ? parse_u64_8(7) : 0 in
  let a6 = (af == 1 || rf == 1) ? parse_u64_8(8) : 0 in
  let a7 = (af == 1 || rf == 1) ? parse_u64_8(9) : 0 in
  let a8 = (af == 1 || rf == 1) ? parse_u64_8(10) : 0 in
  let acc = accrued_reward(a0, a1, a2, a3, a4, a5, a6, a7, a8) in
  let rm = rem_num(a0, a1, a2, a3, a4, a5, a6, a7, a8) in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) : (af == 1 ? (acc < 0 ? 255 : acc - (acc / 250) * 250) : (rf == 1 ? (rm < 0 ? 255 : (rm == 0 ? 0 : 1)) : 2))));
