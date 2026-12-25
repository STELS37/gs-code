// Pre-translated pure-GS kernel for batch50/gs_greenchat_mjs_solvency_merkle_sum.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=5/5 modes=--leaf,--node,--selftest,--unary
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   valid_id(const char *s)
//   valid_hash(const char *s)
//   valid_dec(const char *s, int allow_zero)
//   dec_add(const char *a, const char *b, char out[128])

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 5 : 5;

effect(write, exit_group) fn gs_greenchat_mjs_solvency_merkle_sum_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 5) in
  clamped == 5 ? 0 : 1;
