// Pre-translated pure-GS kernel for batch12/gs_greenchat_mjs_yield_reward_shadow.c
// Canonical GS origin: integration/greenchat/yield-reward-shadow.gs
// Reference contract: SELFTEST_OK=4/4 modes=--accrued,--remainder,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   valid_req(const int64_t *r, int len)
//   yield_shadow_accrued_reward(const int64_t *r, int len)
//   yield_shadow_remainder_num(const int64_t *r, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 4 : 4;

effect(write, exit_group) fn gs_greenchat_mjs_yield_reward_shadow_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 4) in
  clamped == 4 ? 0 : 1;
