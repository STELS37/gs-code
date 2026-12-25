// Pure-GS zero-libc port of src/cli.mjs agent session review/changes/testPlan/verify guards (W83).
// Mirrors lines 13115-13177. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: session_expected_ok(curr_eq, base_eq) -> 1 ok, 0 stale
//   mode=2: changes_bundle_target(has_ctx_opts, section_kind) -> 0=none, 1=baseline, 2=current, 3=invalid_section
//   mode=3: test_plan_input_ok(has_catalog, has_coverage, has_base_cat, has_base_cov) -> 1 ok, 0 invalid
//   mode=4: test_plan_prev_mode(has_base_cat, has_base_cov) -> 0=base_catalog, 1=effective, 2=from_base_coverage
//   mode=5: verify_input_ok(has_oracle, has_contract) -> 1 ok, 0 invalid (must be XOR)
//   mode=6: verify_case_failing(base_passed, cand_passed) -> 1 failing, 0 passed

fn session_expected_ok(curr_eq:int, base_eq:int) -> int =
  (curr_eq != 0 && base_eq != 0) ? 1 : 0;

fn changes_bundle_target(has_ctx_opts:int, section_kind:int) -> int =
  has_ctx_opts == 0 ? 0 :
  (section_kind == 1 ? 1 :
  (section_kind == 2 ? 2 : 3));

fn test_plan_input_ok(has_catalog:int, has_coverage:int, has_base_cat:int, has_base_cov:int) -> int =
  ((has_catalog != 0 && has_coverage != 0) || (has_catalog == 0 && has_coverage == 0)) ? 0 :
  ((has_base_cat != 0 && has_base_cov != 0) ? 0 : 1);

fn test_plan_prev_mode(has_base_cat:int, has_base_cov:int) -> int =
  has_base_cat != 0 ? 0 :
  (has_base_cov == 0 ? 1 : 2);

fn verify_input_ok(has_oracle:int, has_contract:int) -> int =
  ((has_oracle != 0 && has_contract != 0) || (has_oracle == 0 && has_contract == 0)) ? 0 : 1;

fn verify_case_failing(base_passed:int, cand_passed:int) -> int =
  (base_passed == 0 || cand_passed == 0) ? 1 : 0;

fn selftest() -> int =
  session_expected_ok(1, 1) != 1 ? 1 :
  (session_expected_ok(1, 0) != 0 ? 2 :
  (session_expected_ok(0, 1) != 0 ? 3 :
  (changes_bundle_target(0, 9) != 0 ? 4 :
  (changes_bundle_target(1, 1) != 1 ? 5 :
  (changes_bundle_target(1, 2) != 2 ? 6 :
  (changes_bundle_target(1, 0) != 3 ? 7 :
  (test_plan_input_ok(1, 0, 0, 0) != 1 ? 8 :
  (test_plan_input_ok(1, 1, 0, 0) != 0 ? 9 :
  (test_plan_input_ok(0, 0, 0, 0) != 0 ? 10 :
  (test_plan_input_ok(1, 0, 1, 1) != 0 ? 11 :
  (test_plan_prev_mode(0, 1) != 2 ? 12 :
  (verify_input_ok(1, 0) != 1 ? 13 :
  (verify_input_ok(1, 1) != 0 ? 14 :
  (verify_case_failing(1, 0) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? session_expected_ok(a, b) :
  (mode == 2 ? changes_bundle_target(a, b) :
  (mode == 3 ? test_plan_input_ok(a, b, c, d) :
  (mode == 4 ? test_plan_prev_mode(a, b) :
  (mode == 5 ? verify_input_ok(a, b) :
  (mode == 6 ? verify_case_failing(a, b) : -99))))));
