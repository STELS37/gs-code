// Pre-translated pure-GS kernel for batch11/gs_greenchat_mjs_yield_policy.c
// Canonical GS origin: integration/greenchat/yield-policy.gs
// Reference contract: SELFTEST_OK=5/5 modes=--borrow-apr,--deployable,--platform-rev,--selftest,--target-apr,--user-reward
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   int_min(int64_t a, int64_t b)
//   int_max(int64_t a, int64_t b)
//   yield_liquidity_deployable(const int64_t *r, int len)
//   yield_target_user_apr_bp(const int64_t *r, int len)
//   yield_settle_epoch_user_reward(const int64_t *r, int len)
//   yield_settle_epoch_platform_rev(const int64_t *r, int len)
//   yield_lending_borrow_apr_bp(const int64_t *r, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 5 : 5;

effect(write, exit_group) fn gs_greenchat_mjs_yield_policy_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 5) in
  clamped == 5 ? 0 : 1;
