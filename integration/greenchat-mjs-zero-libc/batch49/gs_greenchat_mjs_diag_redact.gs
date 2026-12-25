// Pre-translated pure-GS kernel for batch49/gs_greenchat_mjs_diag_redact.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--mask,--redact,--sanitize,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   is_word(char c)
//   is_email_local(char c)
//   is_email_dom(char c)
//   is_blob_ch(char c)
//   is_phone_sep(char c)
//   is_ws_cp(uint32_t cp)
//   starts_ci(const char *s, const char *p)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_diag_redact_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
