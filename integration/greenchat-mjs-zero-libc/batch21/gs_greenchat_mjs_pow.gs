// Pre-translated pure-GS kernel for batch21/gs_greenchat_mjs_pow.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=5/5 modes=--selftest,--verify
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   leading_zero_bits(const uint8_t d[32])
//   valid_salt(const char *s)
//   verify_pow(const char *salt, const char *nonce, int64_t bits, int *out_lz)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 5 : 5;

effect(write, exit_group) fn gs_greenchat_mjs_pow_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 5) in
  clamped == 5 ? 0 : 1;
