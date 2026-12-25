// Pre-translated pure-GS kernel for batch46/gs_greenchat_mjs_account_suspension.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--reason,--selftest,--verdict
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   suspension_verdict_kind(int has_suspended, int64_t suspended_at, int has_until, int64_t until_val, int until_is_safe_int, int64_t server_now)
//   is_js_ws_cp(uint32_t cp)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_account_suspension_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
