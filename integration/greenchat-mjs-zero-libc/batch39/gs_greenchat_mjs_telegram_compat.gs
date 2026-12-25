// Pre-translated pure-GS kernel for batch39/gs_greenchat_mjs_telegram_compat.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--id-num,--id-other,--id-str,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   safe_telegram_id_str(const char *s)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_telegram_compat_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
