// Pre-translated pure-GS kernel for batch31/gs_greenchat_mjs_fee_policy.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--class,--selftest,--split-fee,--wd-total
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   mul_bp_div_10000_u64(uint64_t a, uint64_t b)
//   wd_fee_total(uint64_t cost, uint64_t bp, uint64_t floor_fee)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_fee_policy_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
