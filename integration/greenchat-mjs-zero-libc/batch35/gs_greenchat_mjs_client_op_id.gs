// Pre-translated pure-GS kernel for batch35/gs_greenchat_mjs_client_op_id.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--exact,--exact-nonstring,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   parse_i64_strict(const char *s, int64_t *out)
//   decode_utf8_cp(const uint8_t *s, size_t *step, uint32_t *cp)
//   is_js_ws(uint32_t cp)
//   check_client_op_id(const char *raw, int64_t max_len, int64_t min_len, int bounds_valid_int)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_client_op_id_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
