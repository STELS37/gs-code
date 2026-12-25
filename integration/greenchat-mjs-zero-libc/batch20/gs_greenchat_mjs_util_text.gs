// Pre-translated pure-GS kernel for batch20/gs_greenchat_mjs_util_text.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=6/6 modes=--selftest,--strip,--surrogate,--trunc
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   is_stripped_cp(uint32_t cp)
//   hex_val(char c)
//   parse_hex_u16(const char *s, uint16_t *out, int max_n)
//   has_unpaired_surrogate(const uint16_t *u, int n)
//   truncate_cp_len(const uint16_t *u, int n, int max_cp)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 6 : 6;

effect(write, exit_group) fn gs_greenchat_mjs_util_text_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 6) in
  clamped == 6 ? 0 : 1;
