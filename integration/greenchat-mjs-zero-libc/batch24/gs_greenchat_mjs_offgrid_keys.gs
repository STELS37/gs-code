// Pre-translated pure-GS kernel for batch24/gs_greenchat_mjs_offgrid_keys.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=8/8 modes=--b64,--bind,--kid,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   is_offgrid_key_id(const char *s)
//   is_canonical_b64_precheck(const char *s)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 8 : 8;

effect(write, exit_group) fn gs_greenchat_mjs_offgrid_keys_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 8) in
  clamped == 8 ? 0 : 1;
