// Pure-GS zero-libc port of src/mcp-stdio.mjs tensor budget violations (W57).
// Mirrors violations(metrics, budget) (lines 1520-1528).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: nonfinite_violation(nonfinite_mismatches) -> 1 violation, 0 ok
//   mode=2: metric_violation(is_null, actual, limit) -> 1 violation, 0 ok
//   mode=3: budget_violation_count(nonfinite, v1, v2, v3, v4) -> count 0..5
//   mode=4: budget_pass(nonfinite, v1, v2, v3, v4) -> 1 pass, 0 fail
//   mode=5: margin_to_limit(is_null, actual, limit) -> limit - actual, or -1 if violated

fn b1(x:int) -> int = x != 0 ? 1 : 0;

fn nonfinite_violation(nonfinite_mismatches:int) -> int = b1(nonfinite_mismatches);

fn metric_violation(is_null:int, actual:int, limit:int) -> int =
  (is_null != 0 || actual > limit) ? 1 : 0;

fn budget_violation_count(nf:int, v1:int, v2:int, v3:int, v4:int) -> int =
  b1(nf) + b1(v1) + b1(v2) + b1(v3) + b1(v4);

fn budget_pass(nf:int, v1:int, v2:int, v3:int, v4:int) -> int =
  budget_violation_count(nf, v1, v2, v3, v4) == 0 ? 1 : 0;

fn margin_to_limit(is_null:int, actual:int, limit:int) -> int =
  (is_null != 0 || actual > limit) ? -1 : (limit - actual);

fn selftest() -> int =
  nonfinite_violation(0) != 0 ? 1 :
  (nonfinite_violation(2) != 1 ? 2 :
  (metric_violation(1, 0, 100) != 1 ? 3 :
  (metric_violation(0, 101, 100) != 1 ? 4 :
  (metric_violation(0, 100, 100) != 0 ? 5 :
  (metric_violation(0, 50, 100) != 0 ? 6 :
  (budget_violation_count(0, 0, 0, 0, 0) != 0 ? 7 :
  (budget_violation_count(1, 0, 1, 0, 1) != 3 ? 8 :
  (budget_pass(0, 0, 0, 0, 0) != 1 ? 9 :
  (budget_pass(0, 0, 0, 1, 0) != 0 ? 10 :
  (margin_to_limit(0, 35, 100) != 65 ? 11 :
  (margin_to_limit(1, 35, 100) != -1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? nonfinite_violation(a) :
  (mode == 2 ? metric_violation(a, b, c) :
  (mode == 3 ? budget_violation_count(a, b, c, d, e) :
  (mode == 4 ? budget_pass(a, b, c, d, e) :
  (mode == 5 ? margin_to_limit(a, b, c) : -99)))));
