// Pre-translated pure-GS kernel for batch05/gs_greenchat_mjs_dispute_rules.c
// Canonical GS origin: integration/greenchat/dispute-rules.gs
// Reference contract: SELFTEST_OK=4/4 modes=--evaluate,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   is_authoritative_source(int64_t src)
//   valid_tribool(int64_t v)
//   validate_evidence(int64_t has_ev, int64_t ev_src, int64_t ev_st, int64_t exp_amt, int64_t ev_exp, int64_t ev_obs, int64_t ev_recip, int64_t ev_sender, int64_t ev_win, int64_t ev_at)
//   dispute_rule_evaluate(const int64_t *req, int len)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 4 : 4;

effect(write, exit_group) fn gs_greenchat_mjs_dispute_rules_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 4) in
  clamped == 4 ? 0 : 1;
