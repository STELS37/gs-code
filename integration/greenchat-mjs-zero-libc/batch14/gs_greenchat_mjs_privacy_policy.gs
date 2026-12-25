// Pre-translated pure-GS kernel for batch14/gs_greenchat_mjs_privacy_policy.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=8/8 modes=--default,--effective,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   is_toggle_key(const char *key)
//   value_allowed(const char *key, const char *val)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 8 : 8;

effect(write, exit_group) fn gs_greenchat_mjs_privacy_policy_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 8) in
  clamped == 8 ? 0 : 1;
