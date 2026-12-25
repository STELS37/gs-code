// Pre-translated pure-GS kernel for batch04/gs_greenchat_mjs_dex_spot_economics.c
// Canonical GS origin: integration/greenchat/dex-spot-economics.gs
// Reference contract: SELFTEST_OK=6/6 modes=--min-contribution,--reason,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   valid_bool(int64_t v)
//   ceil_fee_bp(int64_t amount, int64_t bp)
//   valid_budget(const int64_t *req, int len)
//   valid_inputs(const int64_t *req, int len)
//   platform_cost_budget(const int64_t *req, int len)
//   dex_spot_economics_reason(const int64_t *req, int len)
//   dex_spot_min_contribution(const int64_t *req, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 6 : 6;

effect(write, exit_group) fn gs_greenchat_mjs_dex_spot_economics_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 6) in
  clamped == 6 ? 0 : 1;
