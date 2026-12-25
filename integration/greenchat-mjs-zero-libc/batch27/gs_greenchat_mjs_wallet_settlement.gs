// Pure-GS W1 multi-mode CLI: batch27/gs_greenchat_mjs_wallet_settlement.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch27/gs_greenchat_mjs_wallet_settlement.c
// Modes:
//   --selftest                   -> exit 0 if 7/7 checks pass (else 1)
//   --payout <amt> <mf> <mr>     -> exit 0=valid (3=invalid settlement)
//   --escrow <tot> <ms> <mf>     -> exit 0=valid (3=invalid settlement)
//   --tier <vip> <req>           -> exit 0=valid (3=invalid settlement)
//   invalid argc/mode            -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_payout_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 112) == 1 &&
  eq_b(ai, 3, 97) == 1 && eq_b(ai, 4, 121) == 1 && eq_b(ai, 5, 111) == 1 &&
  eq_b(ai, 6, 117) == 1 && eq_b(ai, 7, 116) == 1 && eq_b(ai, 8, 0) == 1 ? 1 : 0;

fn is_escrow_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 101) == 1 &&
  eq_b(ai, 3, 115) == 1 && eq_b(ai, 4, 99) == 1 && eq_b(ai, 5, 114) == 1 &&
  eq_b(ai, 6, 111) == 1 && eq_b(ai, 7, 119) == 1 && eq_b(ai, 8, 0) == 1 ? 1 : 0;

fn is_tier_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 116) == 1 &&
  eq_b(ai, 3, 105) == 1 && eq_b(ai, 4, 101) == 1 && eq_b(ai, 5, 114) == 1 &&
  eq_b(ai, 6, 0) == 1 ? 1 : 0;

fn parse_u64_8(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  let c7 = cli_argv_byte(ai, 7) in
  c0 == 45 ? -1 :
  is_dig(c0) == 0 ? -1 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? -1 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? -1 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? -1 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? -1 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_dig(c5) == 0 ? -1 :
  let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_dig(c6) == 0 ? -1 :
  let v6 = v5 * 10 + (c6 - 48) in
  c7 == 0 ? v6 : (is_dig(c7) == 0 ? -1 : v6 * 10 + (c7 - 48))))))));

fn valid_payout(amt:int, mf:int, mr:int) -> int =
  (amt < 0 || mf < 0 || mr < 0 || amt < mf) ? 0 :
  (amt - mf > mr + 1000000) ? 0 : 1;

fn valid_escrow(tot:int, ms:int, mf:int) -> int =
  (tot < 0 || ms < 0 || mf < 0 || tot < ms) ? 0 :
  (tot - ms > mf + 5000000) ? 0 : 1;

fn valid_tier(vip:int, req:int) -> int =
  ((vip != 0 && vip != 1) || req < 0) ? 0 :
  req <= 6000000 - (vip == 1 ? 0 : 1000000) ? 1 : 0;

fn run_selftest(x:int) -> int =
  let c1 = valid_payout(1500000, 200000, 500000) == 1 ? 1 : 0 in
  let c2 = valid_payout(2000001, 500000, 500000) == 0 ? 1 : 0 in
  let c3 = valid_payout(100, 200, 500) == 0 ? 1 : 0 in
  let c4 = valid_escrow(10000000, 4000000, 2000000) == 1 ? 1 : 0 in
  let c5 = valid_escrow(20000000, 10000000, 1000000) == 0 ? 1 : 0 in
  let c6 = valid_tier(0, 1200000) == 1 ? 1 : 0 in
  let c7 = valid_tier(1, 5000000) == 1 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let pf = ac == 5 ? is_payout_flag(1) : 0 in
  let ef = ac == 5 ? is_escrow_flag(1) : 0 in
  let tf = ac == 4 ? is_tier_flag(1) : 0 in
  let anym = (pf == 1 || ef == 1 || tf == 1) ? 1 : 0 in
  let a0 = anym == 1 ? parse_u64_8(2) : 0 in
  let a1 = anym == 1 ? parse_u64_8(3) : 0 in
  let a2 = (pf == 1 || ef == 1) ? parse_u64_8(4) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (pf == 1 ? (valid_payout(a0, a1, a2) == 1 ? 0 : 3) :
    (ef == 1 ? (valid_escrow(a0, a1, a2) == 1 ? 0 : 3) :
    (tf == 1 ? (valid_tier(a0, a1) == 1 ? 0 : 3) : 2)))));
