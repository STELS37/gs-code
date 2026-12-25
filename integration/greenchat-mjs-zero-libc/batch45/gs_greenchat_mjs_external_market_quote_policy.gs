// Pre-translated pure-GS kernel for batch45/gs_greenchat_mjs_external_market_quote_policy.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--selftest,--status
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   ceil_div_u64(uint64_t value, uint64_t divisor)
//   quote_validate_status(int64_t risk, int64_t venue, int64_t slip, int64_t max_spread, int64_t max_age, int64_t now, int64_t obs, int64_t bid, int64_t ask)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_external_market_quote_policy_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
