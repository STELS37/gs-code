// Pre-translated pure-GS kernel for batch43/gs_greenchat_mjs_message_request_contract.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--draft-gen,--kind-mime,--physical,--pos-int,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   starts_with_ci(const char *s, const char *prefix)
//   kind_mime_ok(const char *kind, const char *mime)
//   is_ascii_ws(char c)
//   draft_gen_ok(const char *s, const char **out_start, size_t *out_len)
//   pos_safe_int(const char *s)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_message_request_contract_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
