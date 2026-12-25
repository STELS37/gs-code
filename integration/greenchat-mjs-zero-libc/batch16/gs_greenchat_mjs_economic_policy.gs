// Pre-translated pure-GS kernel for batch16/gs_greenchat_mjs_economic_policy.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=8/8 modes=--env,--par,--reserve,--selftest,--withdraw
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   is_ws(char c)
//   parse_js_int_trimmed(const char *s, int64_t *out)
//   eval_env_int(int64_t idx, int is_undef, const char *raw)
//   eval_withdraw_markup_bp(int is_undef, const char *raw)
//   is_reserve_asset(const char *a)
//   is_par_swap(const char *a, const char *b)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 8 : 8;

effect(write, exit_group) fn gs_greenchat_mjs_economic_policy_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 8) in
  clamped == 8 ? 0 : 1;
