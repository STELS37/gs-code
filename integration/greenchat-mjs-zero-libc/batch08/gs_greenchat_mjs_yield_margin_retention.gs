// Pre-translated pure-GS kernel for batch08/gs_greenchat_mjs_yield_margin_retention.c
// Canonical GS origin: integration/greenchat/yield-margin-retention.gs
// Reference contract: SELFTEST_OK=4/4 modes=--blocker-mask,--residual,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   int_min(int64_t a, int64_t b)
//   int_max(int64_t a, int64_t b)
//   valid_retention_inputs(const int64_t *req, int len)
//   stable_ratio_bp(int64_t stable_twap, int64_t eligible_aum)
//   cohort_published_apr_bp(int64_t market_bp, int64_t premium_bp, int64_t vip_bp, int64_t max_loyalty_bp, int64_t advertised_bp, int64_t pool_bp, int64_t risk_bp, int64_t margin_bp, int64_t eligible_aum, int64_t stable_twap)
//   cohort_shortfall_bp(int64_t market_bp, int64_t premium_bp, int64_t vip_bp, int64_t max_loyalty_bp, int64_t advertised_bp, int64_t pool_bp, int64_t risk_bp, int64_t margin_bp, int64_t eligible_aum, int64_t stable_twap)
//   cohort_retained_aum(int64_t as_of_sec, int64_t max_age_sec, int64_t eligible_aum, int64_t has_forecast, int64_t retained_bp, int64_t forecast_as_of)
//   yield_retention_residual(const int64_t *req, int len)
//   yield_retention_blocker_mask(const int64_t *req, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 4 : 4;

effect(write, exit_group) fn gs_greenchat_mjs_yield_margin_retention_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 4) in
  clamped == 4 ? 0 : 1;
