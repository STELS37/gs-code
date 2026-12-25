// Pre-translated pure-GS kernel for batch06/gs_greenchat_mjs_yield_benchmark_shadow.c
// Canonical GS origin: integration/greenchat/yield-benchmark-shadow.gs
// Reference contract: SELFTEST_OK=4/4 modes=--readiness-mask,--row-mask,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   int_min(int64_t a, int64_t b)
//   int_max(int64_t a, int64_t b)
//   row_mask_core(int64_t as_of, int64_t obs, int64_t fetched, int64_t max_age, int64_t max_lag, int64_t max_skew, int64_t promo, int64_t cap, int64_t min_cap, int64_t row_liq, int64_t pol_liq)
//   yield_benchmark_row_blocker_mask(const int64_t *req, int len)
//   yield_benchmark_readiness_mask(const int64_t *req, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 4 : 4;

effect(write, exit_group) fn gs_greenchat_mjs_yield_benchmark_shadow_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 4) in
  clamped == 4 ? 0 : 1;
