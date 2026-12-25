// Pure-GS zero-libc port of src/evolution.mjs createEvolutionAnalysis resolve/related/compare guards (W85).
// Mirrors lines 2921-3027. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: resolve_input_ok(has_exp, has_base, has_goals) -> 1 valid, 0 invalid
//   mode=2: related_rank(task_eq, base_eq, has_family, family_eq) -> 0=exact-task, 1=same-baseline, 2=comp-family, 3=shared-comp
//   mode=3: compare_input_ok(has_dup_obj, has_reported, has_measurement) -> 1 valid, 0 invalid
//   mode=4: compare_assessment(ev_positive, all_measured) -> 0=comparable, 1=incomplete-metrics, 2=not-semantically-established
//   mode=5: pareto_label(has_dominator) -> 0=frontier, 1=dominated
//   mode=6: objective_key_unique(total_obj, unique_obj) -> 1 unique, 0 dup

fn resolve_input_ok(has_exp:int, has_base:int, has_goals:int) -> int =
  ((has_exp != 0 && has_base != 0) || (has_exp == 0 && has_base == 0)) ? 0 :
  ((has_exp != 0 && has_goals != 0) ? 0 : 1);

fn related_rank(task_eq:int, base_eq:int, has_family:int, family_eq:int) -> int =
  task_eq != 0 ? 0 :
  (base_eq != 0 ? 1 :
  ((has_family != 0 && family_eq != 0) ? 2 : 3));

fn compare_input_ok(has_dup_obj:int, has_reported:int, has_measurement:int) -> int =
  has_dup_obj != 0 ? 0 :
  ((has_reported != 0 && has_measurement == 0) ? 0 : 1);

fn compare_assessment(ev_positive:int, all_measured:int) -> int =
  ev_positive == 0 ? 2 :
  (all_measured != 0 ? 0 : 1);

fn pareto_label(has_dominator:int) -> int =
  has_dominator != 0 ? 1 : 0;

fn objective_key_unique(total_obj:int, unique_obj:int) -> int =
  (total_obj > 0 && total_obj == unique_obj) ? 1 : 0;

fn selftest() -> int =
  resolve_input_ok(1, 0, 0) != 1 ? 1 :
  (resolve_input_ok(1, 1, 0) != 0 ? 2 :
  (resolve_input_ok(0, 0, 0) != 0 ? 3 :
  (resolve_input_ok(1, 0, 1) != 0 ? 4 :
  (resolve_input_ok(0, 1, 1) != 1 ? 5 :
  (related_rank(1, 1, 1, 1) != 0 ? 6 :
  (related_rank(0, 1, 1, 1) != 1 ? 7 :
  (related_rank(0, 0, 1, 1) != 2 ? 8 :
  (related_rank(0, 0, 0, 1) != 3 ? 9 :
  (compare_input_ok(1, 0, 1) != 0 ? 10 :
  (compare_input_ok(0, 1, 0) != 0 ? 11 :
  (compare_input_ok(0, 1, 1) != 1 ? 12 :
  (compare_assessment(0, 1) != 2 ? 13 :
  (compare_assessment(1, 1) != 0 ? 14 :
  (pareto_label(1) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? resolve_input_ok(a, b, c) :
  (mode == 2 ? related_rank(a, b, c, d) :
  (mode == 3 ? compare_input_ok(a, b, c) :
  (mode == 4 ? compare_assessment(a, b) :
  (mode == 5 ? pareto_label(a) :
  (mode == 6 ? objective_key_unique(a, b) : -99))))));
