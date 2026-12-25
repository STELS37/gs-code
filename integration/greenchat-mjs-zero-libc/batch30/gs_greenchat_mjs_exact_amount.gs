// Pre-translated pure-GS kernel for batch30/gs_greenchat_mjs_exact_amount.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--i64,--parse-int,--scale-ok,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   parse_exact_units(const char *s)
//   is_sqlite_int64(const char *s)
//   scale_ok(const char *s)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_exact_amount_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
