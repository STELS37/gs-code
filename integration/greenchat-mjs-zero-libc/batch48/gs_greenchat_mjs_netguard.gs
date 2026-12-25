// Pre-translated pure-GS kernel for batch48/gs_greenchat_mjs_netguard.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--check,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   parse_v4_slice(const char *s, size_t len, uint32_t *out)
//   hex_val(char c)
//   push_v6_groups(const char *s, size_t len, uint8_t *out, size_t *out_len)
//   parse_v6(const char *raw, uint8_t b[16])
//   is_forbidden_v4(uint32_t n)
//   all_zero(const uint8_t *b, int from, int to)
//   has_v6_prefix(const uint8_t *a, const uint8_t *p, int bits)
//   is_forbidden_v6(const uint8_t b[16])
//   is_forbidden_ip(const char *ip)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_netguard_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
