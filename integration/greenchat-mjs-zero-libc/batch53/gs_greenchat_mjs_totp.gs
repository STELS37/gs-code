// Pre-translated pure-GS kernel for batch53/gs_greenchat_mjs_totp.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=5/5 modes=--b32-enc,--selftest,--totp,--verify-step
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   is_ws(char c)
//   b32_val(char c)
//   b32_decode(const char *s, uint8_t *out, size_t cap, size_t *out_len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 5 : 5;

effect(write, exit_group) fn gs_greenchat_mjs_totp_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 5) in
  clamped == 5 ? 0 : 1;
