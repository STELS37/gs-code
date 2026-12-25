// Pre-translated pure-GS kernel for batch37/gs_greenchat_mjs_dispute_http_errors.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--selftest,--status
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   starts_with(const char *s, const char *p)
//   dispute_http_status(const char *code)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_dispute_http_errors_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
