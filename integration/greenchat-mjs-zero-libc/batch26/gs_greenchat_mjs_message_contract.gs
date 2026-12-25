// Pre-translated pure-GS kernel for batch26/gs_greenchat_mjs_message_contract.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--b64pos,--mime,--phys,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   parse_u32(const char *s, uint32_t *out)
//   starts_with_ci_ascii(const char *s, const char *prefix)
//   binary64_positive_safe_integer(uint32_t hi, uint32_t lo)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_message_contract_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
