// Pure-GS W1 multi-mode CLI: batch13/gs_greenchat_mjs_evm_fee_components.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch13/gs_greenchat_mjs_evm_fee_components.c
// Modes:
//   --selftest                                      -> exit 0 if 4/4 checks pass (else 1)
//   --eval <chain> <gasLimit> <gasPrice> <rawL1> <rawOp>
//                                                   -> exit (ok*10 + model): 0=invalid/null, 1=invalid/op_stack,
//                                                      11=ok/op_stack, 12=ok/execution
//   invalid argc/mode                               -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_eval_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 101 && cli_argv_byte(ai, 3) == 118 &&
  cli_argv_byte(ai, 4) == 97 && cli_argv_byte(ai, 5) == 108 &&
  cli_argv_byte(ai, 6) == 0 ? 1 : 0;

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

// 1=op_stack, 2=execution, 0=unknown
fn chain_model(cid:int) -> int =
  (cid == 10 || cid == 8453 || cid == 42220) ? 1 :
  (cid == 1 || cid == 56 || cid == 137 || cid == 42161 || cid == 43114) ? 2 : 0;

fn evm_ok(cid:int, gas:int, gp:int) -> int =
  chain_model(cid) != 0 && gas > 0 && gp > 0 ? 1 : 0;

fn op_ceil_5_4(raw:int) -> int = (raw * 5 + 3) / 4;

fn run_selftest(x:int) -> int =
  let c1 = (evm_ok(10, 21000, 1000000) == 1 && chain_model(10) == 1 && op_ceil_5_4(100) == 125 && op_ceil_5_4(777) == 972) ? 1 : 0 in
  let c2 = (evm_ok(1, 21000, 1000000) == 1 && chain_model(1) == 2 && 21000 * 1000000 == 21000000000) ? 1 : 0 in
  let c3 = (evm_ok(999, 21000, 1000000) == 0 && chain_model(999) == 0) ? 1 : 0 in
  let c4 = (evm_ok(8453, 0, 1000000) == 0 && chain_model(8453) == 1 && op_ceil_5_4(1) == 2) ? 1 : 0 in
  c1 + c2 + c3 + c4 == 4 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let ef = ac == 7 ? is_eval_flag(1) : 0 in
  let cid = ef == 1 ? parse_u64_8(2) : -1 in
  let gas = ef == 1 ? parse_u64_8(3) : -1 in
  let gp = ef == 1 ? parse_u64_8(4) : -1 in
  let l1 = ef == 1 ? parse_u64_8(5) : -1 in
  let op = ef == 1 ? parse_u64_8(6) : -1 in
  let bad = (cid < 0 || gas < 0 || gp < 0 || l1 < 0 || op < 0) ? 1 : 0 in
  let m = chain_model(cid) in
  let ok = evm_ok(cid, gas, gp) in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) : (ef == 1 ? (bad == 1 ? 2 : ok * 10 + m) : 2)));
