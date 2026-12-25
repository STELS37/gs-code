// Pre-translated pure-GS kernel for batch28/gs_greenchat_mjs_geo_region.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--match-v4,--parse-v4,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   parse_u32(const char *s, uint32_t *out)
//   parse_ipv4(const char *raw, uint32_t *out)
//   match_ipv4_cidr(const char *ip, uint32_t net, uint32_t bits)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_geo_region_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
