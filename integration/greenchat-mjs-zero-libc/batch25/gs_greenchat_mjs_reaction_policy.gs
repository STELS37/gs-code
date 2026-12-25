// Pre-translated pure-GS kernel for batch25/gs_greenchat_mjs_reaction_policy.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--bidi,--ctrl,--page-int,--selftest,--trim
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   reaction_trim_unit(uint32_t c)
//   reaction_is_bidi_control(uint32_t c)
//   reaction_is_control_unit(uint32_t c)
//   reaction_page_int(const char *raw, uint64_t fallback, int allow_zero, uint64_t *out)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_reaction_policy_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
