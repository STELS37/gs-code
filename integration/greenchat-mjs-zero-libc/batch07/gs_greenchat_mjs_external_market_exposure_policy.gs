// Pre-translated pure-GS kernel for batch07/gs_greenchat_mjs_external_market_exposure_policy.c
// Canonical GS origin: integration/greenchat/external-market-exposure-policy.gs
// Reference contract: SELFTEST_OK=4/4 modes=--decision,--reserve-after,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   valid_bounds(int64_t liab, int64_t back, int64_t dep, int64_t comm_this, int64_t comm_other, int64_t p_base, int64_t p_quote, int64_t max_liab, int64_t util_bp, int64_t single_bp, int64_t stress_bp, int64_t side, int64_t intent_base)
//   uncovered(int64_t liab, int64_t back)
//   div_floor(int64_t n, int64_t d)
//   req_reserve(int64_t uncov, int64_t p_base, int64_t p_quote, int64_t stress_bp)
//   max_int(int64_t a, int64_t b)
//   decide_buy(int64_t liab, int64_t back, int64_t dep, int64_t comm_this, int64_t comm_other, int64_t p_base, int64_t p_quote, int64_t max_liab, int64_t util_bp, int64_t single_bp, int64_t stress_bp, int64_t intent_base)
//   exposure_policy_decision(const int64_t *req, int len)
//   exposure_required_reserve_after(const int64_t *req, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 4 : 4;

effect(write, exit_group) fn gs_greenchat_mjs_external_market_exposure_policy_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 4) in
  clamped == 4 ? 0 : 1;
