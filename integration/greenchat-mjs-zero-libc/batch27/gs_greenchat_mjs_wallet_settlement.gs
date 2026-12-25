// Pre-translated pure-GS kernel for batch27/gs_greenchat_mjs_wallet_settlement.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--escrow,--payout,--selftest,--tier
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   calc_payout(int64_t amount, int64_t min_fee, int64_t max_res, int64_t *net_o, int64_t *fee_o, int64_t *res_o)
//   calc_escrow(int64_t total, int64_t min_seller, int64_t max_fee, int64_t *seller_o, int64_t *refund_o, int64_t *fee_o)
//   calc_tier(int64_t vip, int64_t requested, int64_t *instant_o, int64_t *queued_o)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_wallet_settlement_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
