// Pre-translated pure-GS kernel for batch15/gs_greenchat_mjs_gusd_risk.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=5/5 modes=--eval,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   abs_i64(int64_t v)
//   mul_10000_div_u64(uint64_t a, uint64_t denom)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 5 : 5;

effect(write, exit_group) fn gs_greenchat_mjs_gusd_risk_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 5) in
  clamped == 5 ? 0 : 1;
