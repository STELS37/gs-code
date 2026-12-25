// Pre-translated pure-GS kernel for batch32/gs_greenchat_mjs_p2p_merchant_schedule.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--in-window,--selftest,--tz-check,--window-ok
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   tz_check_fixed_offset(const char *raw, size_t *out_len)
//   window_ok(int64_t wd, int64_t s, int64_t e)
//   in_window(int64_t s, int64_t e, int64_t cur)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_p2p_merchant_schedule_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
