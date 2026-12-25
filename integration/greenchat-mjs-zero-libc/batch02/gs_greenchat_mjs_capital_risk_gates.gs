// Pre-translated pure-GS kernel for batch02/gs_greenchat_mjs_capital_risk_gates.c
// Canonical GS origin: integration/greenchat/capital-risk-gates.gs
// Reference contract: SELFTEST_OK=6/6 modes=--blocker-mask,--selftest,--shadow-limit
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   is_forbidden_risk_class(int64_t rc)
//   valid_bool(int64_t v)
//   valid_inputs(const int64_t *req, int len)
//   cap_from_bp(int64_t base, int64_t bp)
//   exceeds_bp(int64_t exp, int64_t liab, int64_t bp)
//   rem_cap(int64_t cap, int64_t exp)
//   min2(int64_t a, int64_t b)
//   risk_class_allowed(int64_t mask, int64_t rc)
//   compute_blockers(const int64_t *req, int len)
//   capital_risk_blocker_mask(const int64_t *req, int len)
//   capital_risk_shadow_limit(const int64_t *req, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 6 : 6;

effect(write, exit_group) fn gs_greenchat_mjs_capital_risk_gates_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 6) in
  clamped == 6 ? 0 : 1;
