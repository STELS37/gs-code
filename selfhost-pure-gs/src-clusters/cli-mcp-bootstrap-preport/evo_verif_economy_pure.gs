// Pure-GS zero-libc port of src/evolution.mjs verification economy & measurement disagreement logic (W50).
// Mirrors verificationPortfolio (lines 1468-1491), observationMeasurement (1643-1655),
// nativeMeasurementDisagreements (1660-1683), and measurementDisagreements (1684-1700).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: verif_benefit_ns(value_per_case_ms, local_cases) -> benefit in ns, or -1 fail-closed
//   mode=2: verif_net_ns(value_per_case_ms, local_cases, est_cost_ns) -> net ns (may be negative), or -999999999 if invalid
//   mode=3: verif_explore_flag(explore_unmeasured, budget_ms, selected_count, unknown_count) -> 1 explore, 0 no, -1 invalid
//   mode=4: metric_direction(baseline, candidate) -> 1 increase, -1 decrease, 0 equal
//   mode=5: deterministic_disagreement(rep_base, rep_cand, act_base, act_cand) -> 1 disagreement, 0 match
//   mode=6: direction_conflict(inc_count, dec_count) -> 1 conflict, 0 ok, -1 invalid

fn max2(x:int, y:int) -> int = x >= y ? x : y;

fn verif_benefit_ns(value_per_case_ms:int, local_cases:int) -> int =
  (value_per_case_ms < 0 || local_cases < 0) ? -1 :
  value_per_case_ms * 1000000 * max2(1, local_cases);

fn verif_net_ns(value_per_case_ms:int, local_cases:int, est_cost_ns:int) -> int =
  (value_per_case_ms < 0 || local_cases < 0 || est_cost_ns < 0) ? -999999999 :
  verif_benefit_ns(value_per_case_ms, local_cases) - max2(1, est_cost_ns);

fn verif_explore_flag(explore_unmeasured:int, budget_ms:int, selected_count:int, unknown_count:int) -> int =
  (budget_ms < 0 || selected_count < 0 || unknown_count < 0) ? -1 :
  ((explore_unmeasured != 0 && budget_ms > 0 && selected_count == 0 && unknown_count > 0) ? 1 : 0);

fn metric_direction(baseline:int, candidate:int) -> int =
  candidate > baseline ? 1 : (candidate < baseline ? -1 : 0);

fn deterministic_disagreement(rep_base:int, rep_cand:int, act_base:int, act_cand:int) -> int =
  (rep_base == act_base && rep_cand == act_cand) ? 0 : 1;

fn direction_conflict(inc_count:int, dec_count:int) -> int =
  (inc_count < 0 || dec_count < 0) ? -1 :
  ((inc_count > 0 && dec_count > 0) ? 1 : 0);

fn selftest() -> int =
  verif_benefit_ns(5, 3) != 15000000 ? 1 :
  (verif_benefit_ns(5, 0) != 5000000 ? 2 :
  (verif_benefit_ns(5, -1) != -1 ? 3 :
  (verif_net_ns(5, 2, 3000000) != 7000000 ? 4 :
  (verif_net_ns(1, 1, 2000000) != -1000000 ? 5 :
  (verif_explore_flag(1, 100, 0, 2) != 1 ? 6 :
  (verif_explore_flag(1, 100, 1, 2) != 0 ? 7 :
  (verif_explore_flag(0, 100, 0, 2) != 0 ? 8 :
  (verif_explore_flag(1, 0, 0, 2) != 0 ? 9 :
  (metric_direction(10, 20) != 1 ? 10 :
  (metric_direction(20, 10) != -1 ? 11 :
  (metric_direction(10, 10) != 0 ? 12 :
  (deterministic_disagreement(100, 90, 100, 90) != 0 ? 13 :
  (direction_conflict(2, 1) != 1 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? verif_benefit_ns(a, b) :
  (mode == 2 ? verif_net_ns(a, b, c) :
  (mode == 3 ? verif_explore_flag(a, b, c, d) :
  (mode == 4 ? metric_direction(a, b) :
  (mode == 5 ? deterministic_disagreement(a, b, c, d) :
  (mode == 6 ? direction_conflict(a, b) : -99))))));
