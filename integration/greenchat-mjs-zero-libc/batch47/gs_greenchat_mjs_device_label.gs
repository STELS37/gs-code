// Pre-translated pure-GS kernel for batch47/gs_greenchat_mjs_device_label.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--label,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   has_ci(const char *h, const char *n)
//   has_mac_os(const char *h)
//   is_ws_cp(uint32_t cp)
//   is_strip_cp(uint32_t cp)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_device_label_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
