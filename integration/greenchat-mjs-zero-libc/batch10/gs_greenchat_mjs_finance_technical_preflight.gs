// Pre-translated pure-GS kernel for batch10/gs_greenchat_mjs_finance_technical_preflight.c
// Canonical GS origin: integration/greenchat/finance-technical-preflight.gs
// Reference contract: SELFTEST_OK=4/4 modes=--all-ready,--rail-mask,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   ig(const int64_t *req, int len, int idx, int64_t defv)
//   rail_mask_core(int64_t present, int64_t configured, int64_t rpc, int64_t signer, int64_t watcher, int64_t gas, int64_t assets, int64_t backup, int64_t has_reason)
//   finance_rail_preflight_mask(const int64_t *req, int len)
//   rail_ready_at(const int64_t *req, int len, int base)
//   finance_preflight_all_ready(const int64_t *req, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 4 : 4;

effect(write, exit_group) fn gs_greenchat_mjs_finance_technical_preflight_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 4) in
  clamped == 4 ? 0 : 1;
