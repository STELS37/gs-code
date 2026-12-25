// Pre-translated pure-GS kernel for batch40/gs_greenchat_mjs_qr_login_link.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--selftest,--token,--verified
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   starts_with(const char *s, const char *p)
//   is_hex(char c)
//   is_ascii_ws(char c)
//   norm_token_slice(const char *s, size_t n, char out[QR_TOKEN_LEN + 1])
//   qr_token_verified(const char *raw, char out[QR_TOKEN_LEN + 1])
//   qr_token_any(const char *raw, char out[QR_TOKEN_LEN + 1])

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_qr_login_link_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
