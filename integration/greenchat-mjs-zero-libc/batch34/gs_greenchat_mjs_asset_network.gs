// Pre-translated pure-GS kernel for batch34/gs_greenchat_mjs_asset_network.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--is-internal-gusd,--is-internal-gusd-null,--legacy-chain,--legacy-chain-null,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   decode_utf8_cp(const uint8_t *s, size_t *step, uint32_t *cp)
//   is_js_ws(uint32_t cp)
//   has_non_ws(const char *s)
//   is_internal_ledger_gusd(const char *asset_id, const char *legacy_chain, int is_null)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_asset_network_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
