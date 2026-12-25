// Pure-GS W1 multi-mode CLI: batch46/gs_greenchat_mjs_account_suspension.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch46/gs_greenchat_mjs_account_suspension.c
// Modes:
//   --selftest                                    -> exit 0 if 7/7 checks pass (else 1)
//   --verdict <hs> <sat> <hu> <uval> <usafe> <now> -> exit 0=none/exp, 1=temp, 2=perm
//   --reason <s>                                  -> exit 0=null/empty, 1=ok, 2=err (echoes non-empty trimmed ASCII)
//   invalid argc/mode                             -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_verdict_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 118) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 114) == 1 && eq_b(ai, 5, 100) == 1 &&
  eq_b(ai, 6, 105) == 1 && eq_b(ai, 7, 99) == 1 && eq_b(ai, 8, 116) == 1 &&
  eq_b(ai, 9, 0) == 1 ? 1 : 0;

fn is_reason_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 114) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 115) == 1 &&
  eq_b(ai, 6, 111) == 1 && eq_b(ai, 7, 110) == 1 && eq_b(ai, 8, 0) == 1 ? 1 : 0;

fn parse_u64_10(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  let c7 = cli_argv_byte(ai, 7) in
  let c8 = cli_argv_byte(ai, 8) in
  let c9 = cli_argv_byte(ai, 9) in
  is_dig(c0) == 0 ? 0 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? 0 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? 0 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? 0 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? 0 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_dig(c5) == 0 ? 0 :
  let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_dig(c6) == 0 ? 0 :
  let v6 = v5 * 10 + (c6 - 48) in
  c7 == 0 ? v6 : (is_dig(c7) == 0 ? 0 :
  let v7 = v6 * 10 + (c7 - 48) in
  c8 == 0 ? v7 : (is_dig(c8) == 0 ? 0 :
  let v8 = v7 * 10 + (c8 - 48) in
  c9 == 0 ? v8 : (is_dig(c9) == 0 ? 0 : v8 * 10 + (c9 - 48))))))))));

fn verdict_kind(hs:int, sat:int, hu:int, uv:int, us:int, now:int) -> int =
  hs == 0 ? 0 :
  let temp = (hu != 0 && us != 0 && uv > sat) ? 1 : 0 in
  (temp == 1 && uv <= now) ? 0 : (temp == 1 ? 1 : 2);

fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 10 || b == 13) ? 1 : 0;

fn reason_nonempty(ai:int) -> int =
  let b0 = cli_argv_byte(ai, 0) in
  let b1 = cli_argv_byte(ai, 1) in
  let b2 = cli_argv_byte(ai, 2) in
  let b3 = cli_argv_byte(ai, 3) in
  b0 == 0 ? 0 :
  (is_ws(b0) == 0 ? 1 :
  (b1 != 0 && is_ws(b1) == 0 ? 1 :
  (b2 != 0 && is_ws(b2) == 0 ? 1 :
  (b3 != 0 && is_ws(b3) == 0 ? 1 : 0))));

fn run_selftest(x:int) -> int =
  let c1 = verdict_kind(0, 0, 0, 0, 0, 1700000000) == 0 ? 1 : 0 in
  let c2 = verdict_kind(1, 1700000000, 0, 0, 0, 1700000500) == 2 ? 1 : 0 in
  let c3 = verdict_kind(1, 1700000000, 1, 1700000000, 1, 1700000500) == 2 ? 1 : 0 in
  let c4 = verdict_kind(1, 1700000000, 1, 1699999999, 1, 1700000500) == 2 ? 1 : 0 in
  let c5 = verdict_kind(1, 1700000000, 1, 1700000100, 0, 1700000500) == 2 ? 1 : 0 in
  let c6 = verdict_kind(1, 1700000000, 1, 1700001000, 1, 1700000500) == 1 ? 1 : 0 in
  let c7 = verdict_kind(1, 1700000000, 1, 1700001000, 1, 1700001000) == 0 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let vf = ac == 8 ? is_verdict_flag(1) : 0 in
  let rf = ac == 3 ? is_reason_flag(1) : 0 in
  let a0 = vf == 1 ? parse_u64_10(2) : 0 in
  let a1 = vf == 1 ? parse_u64_10(3) : 0 in
  let a2 = vf == 1 ? parse_u64_10(4) : 0 in
  let a3 = vf == 1 ? parse_u64_10(5) : 0 in
  let a4 = vf == 1 ? parse_u64_10(6) : 0 in
  let a5 = vf == 1 ? parse_u64_10(7) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (vf == 1 ? verdict_kind(a0, a1, a2, a3, a4, a5) :
    (rf == 1 ? reason_nonempty(2) : 2))));
