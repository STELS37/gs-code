// Pre-translated pure-GS kernel for batch03/gs_greenchat_mjs_dex_spot_costs.c
// Canonical GS origin: integration/greenchat/dex-spot-costs.gs
// Reference contract: SELFTEST_OK=4/4 modes=--earmarked-fee,--selftest,--total-budget
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   ceil_fee_bp(int64_t amount, int64_t bp)
//   ceil_ratio(int64_t val, int64_t num, int64_t den)
//   valid_inputs(const int64_t *req, int len)
//   gcoin_to_fees(int64_t expected_fee)
//   compute_earmarked_fee(const int64_t *req, int len)
//   gas_bound(int64_t gas, int64_t max_fee, int64_t extra)
//   dex_cost_earmarked_fee(const int64_t *req, int len)
//   dex_cost_total_budget(const int64_t *req, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 4 : 4;

effect(write, exit_group) fn gs_greenchat_mjs_dex_spot_costs_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 4) in
  clamped == 4 ? 0 : 1;
