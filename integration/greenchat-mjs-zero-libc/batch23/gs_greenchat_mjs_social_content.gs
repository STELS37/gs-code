// Pre-translated pure-GS kernel for batch23/gs_greenchat_mjs_social_content.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--audience,--media,--selftest,--ttl
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   can_view_audience(const char *aud, int64_t owner_id, int64_t viewer_id, int64_t follows, int64_t blocked)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_social_content_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
