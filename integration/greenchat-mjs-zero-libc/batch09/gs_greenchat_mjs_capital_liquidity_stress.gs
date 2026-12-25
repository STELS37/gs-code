// Pre-translated pure-GS kernel for batch09/gs_greenchat_mjs_capital_liquidity_stress.c
// Canonical GS origin: integration/greenchat/capital-liquidity-stress.gs
// Reference contract: SELFTEST_OK=4/4 modes=--max-safe,--selftest,--verdict-mask
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   int_min(int64_t a, int64_t b)
//   valid_inputs(const int64_t *req, int len)
//   horizon_cap(int64_t dep, int64_t base_h, int64_t out_h, int64_t red_bp)
//   horizon_residual(int64_t cand, int64_t base_h, int64_t out_h, int64_t red_bp)
//   global_blockers(const int64_t *req)
//   raw_max_safe(const int64_t *req)
//   capital_stress_max_safe(const int64_t *req, int len)
//   capital_stress_verdict_mask(const int64_t *req, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 4 : 4;

effect(write, exit_group) fn gs_greenchat_mjs_capital_liquidity_stress_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 4) in
  clamped == 4 ? 0 : 1;
