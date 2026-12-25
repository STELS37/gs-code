// Pure-GS zero-libc port of src/evolution.mjs observationMeasurement & deterministicMetric (W57).
// Mirrors lines 1643-1659.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: has_measurement(metrics_len, has_repro, has_scope) -> 1 valid, 0 skip
//   mode=2: direction_code(baseline, candidate) -> 1 increase, -1 decrease, 0 equal
//   mode=3: is_deterministic_metric(name_ok, unit_ok) -> 1 exact, 0 non-exact
//   mode=4: metric_context_kind(has_scope, is_det, has_repro) -> 2 native, 1 reported, 0 skip
//   mode=5: emit_exact_values(has_scope, is_det) -> 1 emit, 0 omit

fn has_measurement(metrics_len:int, has_repro:int, has_scope:int) -> int =
  (metrics_len > 0 && (has_repro != 0 || has_scope != 0)) ? 1 : 0;

fn direction_code(baseline:int, candidate:int) -> int =
  candidate > baseline ? 1 : (candidate < baseline ? -1 : 0);

fn is_deterministic_metric(name_ok:int, unit_ok:int) -> int =
  (name_ok != 0 && unit_ok != 0) ? 1 : 0;

fn metric_context_kind(has_scope:int, is_det:int, has_repro:int) -> int =
  (has_scope != 0 && is_det != 0) ? 2 : (has_repro != 0 ? 1 : 0);

fn emit_exact_values(has_scope:int, is_det:int) -> int =
  (has_scope != 0 && is_det != 0) ? 1 : 0;

fn selftest() -> int =
  has_measurement(0, 1, 1) != 0 ? 1 :
  (has_measurement(2, 0, 0) != 0 ? 2 :
  (has_measurement(2, 1, 0) != 1 ? 3 :
  (has_measurement(1, 0, 1) != 1 ? 4 :
  (direction_code(10, 15) != 1 ? 5 :
  (direction_code(15, 10) != -1 ? 6 :
  (direction_code(10, 10) != 0 ? 7 :
  (is_deterministic_metric(1, 1) != 1 ? 8 :
  (is_deterministic_metric(1, 0) != 0 ? 9 :
  (metric_context_kind(1, 1, 0) != 2 ? 10 :
  (metric_context_kind(1, 0, 1) != 1 ? 11 :
  (emit_exact_values(1, 1) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? has_measurement(a, b, c) :
  (mode == 2 ? direction_code(a, b) :
  (mode == 3 ? is_deterministic_metric(a, b) :
  (mode == 4 ? metric_context_kind(a, b, c) :
  (mode == 5 ? emit_exact_values(a, b) : -99)))));
