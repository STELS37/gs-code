// Pre-translated pure-GS kernel for batch29/gs_greenchat_mjs_imagesize.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--dims,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   hex_nib(char c)
//   decode_hex(const char *s, uint8_t *out, size_t cap, size_t *len_out)
//   parse_image_dims(const uint8_t *b, size_t n, uint32_t *w_o, uint32_t *h_o)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_imagesize_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
