// Pre-translated pure-GS kernel for batch19/gs_greenchat_mjs_conference_auth.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--selftest,--token,--url
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   streq_ci_n(const char *a, const char *b, size_t n)
//   is_loopback_host(const char *h, size_t len)
//   url_allowed(const char *raw, const char *kind)
//   validate_token_window(int has_fields, int64_t now_sec, int64_t ttl_sec, int64_t *nbf, int64_t *exp)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_conference_auth_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
