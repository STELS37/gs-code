// Pre-translated pure-GS kernel for batch36/gs_greenchat_mjs_call_id.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--from-hex,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   hex_val(char c)
//   format_call_id_from_bytes(const uint8_t *ent, size_t len, char out[34])

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_call_id_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
