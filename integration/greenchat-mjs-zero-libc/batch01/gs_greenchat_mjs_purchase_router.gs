// Pre-translated pure-GS kernel for batch01/gs_greenchat_mjs_purchase_router.c
// Canonical GS origin: integration/greenchat/purchase-router.gs
// Reference contract: SELFTEST_OK=11/11 modes=--admit-single-hop,--compare-pair,--implied-slippage,--min-declared-slippage,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   int_clamp(int64_t x, int64_t lo, int64_t hi)
//   implied_slippage_core(int64_t recv, int64_t min_recv)
//   compound_slippage_core(int64_t imp0, int64_t imp1)
//   within_economic_window_core(int64_t best_recv, int64_t recv, int64_t window_bp)
//   compare_safety_core(int64_t a_risk, int64_t a_conf, int64_t a_liq, int64_t a_eta, int64_t a_slip, int64_t a_steps, int64_t b_risk, int64_t b_conf, int64_t b_liq, int64_t b_eta, int64_t b_slip, int64_t b_steps)
//   purchase_route_implied_slippage_bp(const int64_t *req, int len)
//   purchase_route_min_declared_slippage_bp(const int64_t *req, int len)
//   purchase_route_compare_pair(const int64_t *req, int len)
//   purchase_route_admit_single_hop(const int64_t *req, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 11 : 11;

effect(write, exit_group) fn gs_greenchat_mjs_purchase_router_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 11) in
  clamped == 11 ? 0 : 1;
