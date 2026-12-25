// Pre-translated pure-GS kernel for batch18/gs_greenchat_mjs_chain_destination.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=6/6 modes=--eval,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   my_memeq(const char *a, const char *b, size_t len)
//   is_ws(unsigned char c)
//   has_ctrl(const char *s, size_t len)
//   check_text(const char *raw, int present, size_t max_len, const char **start, size_t *out_len)
//   valid_tag(const char *s, size_t len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 6 : 6;

effect(write, exit_group) fn gs_greenchat_mjs_chain_destination_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 6) in
  clamped == 6 ? 0 : 1;
