// Pure-GS zero-libc port of src/evolution.mjs analysis/Pareto guards (W83).
// Mirrors lines 2841-2899. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: paginate_remaining(total, offset, limit) -> remaining >= 0
//   mode=2: relation_status(conclusive_count, current_count, evidence_count) -> 0=unverified, 1=historical, 2=inconclusive, 3=single_conclusive, 4=conflicting
//   mode=3: metric_ratio_ok(is_absolute, baseline_pos, candidate_nonneg) -> 1 valid, 0 undefined
//   mode=4: interval_dominates_1d(is_max, a_lo, a_hi, b_lo, b_hi) -> 1 strong dominates, 0 no
//   mode=5: compare_baseline_1d(is_max, lo, hi, base_lo, base_hi) -> 0=improves, 1=worse, 2=equal, 3=uncertain
//   mode=6: profile_complete(key_count, fn_count) -> 1 complete, 0 incomplete

fn paginate_remaining(total:int, offset:int, limit:int) -> int =
  offset >= total ? 0 :
  (offset + limit >= total ? 0 : total - offset - limit);

fn relation_status(conclusive_count:int, current_count:int, evidence_count:int) -> int =
  conclusive_count > 1 ? 4 :
  (conclusive_count == 1 ? 3 :
  (current_count > 0 ? 2 :
  (evidence_count > 0 ? 1 : 0)));

fn metric_ratio_ok(is_absolute:int, baseline_pos:int, candidate_nonneg:int) -> int =
  is_absolute != 0 ? 1 :
  ((baseline_pos != 0 && candidate_nonneg != 0) ? 1 : 0);

fn interval_dominates_1d(is_max:int, a_lo:int, a_hi:int, b_lo:int, b_hi:int) -> int =
  is_max == 0 ? (a_hi < b_lo ? 1 : 0) : (a_lo > b_hi ? 1 : 0);

fn compare_baseline_1d(is_max:int, lo:int, hi:int, base_lo:int, base_hi:int) -> int =
  interval_dominates_1d(is_max, lo, hi, base_lo, base_hi) != 0 ? 0 :
  (interval_dominates_1d(is_max, base_lo, base_hi, lo, hi) != 0 ? 1 :
  ((lo == hi && lo == base_lo && base_lo == base_hi) ? 2 : 3));

fn profile_complete(key_count:int, fn_count:int) -> int =
  (key_count > 0 && key_count == fn_count) ? 1 : 0;

fn selftest() -> int =
  paginate_remaining(100, 0, 32) != 68 ? 1 :
  (paginate_remaining(100, 90, 32) != 0 ? 2 :
  (paginate_remaining(10, 20, 5) != 0 ? 3 :
  (relation_status(2, 3, 5) != 4 ? 4 :
  (relation_status(1, 2, 2) != 3 ? 5 :
  (relation_status(0, 1, 2) != 2 ? 6 :
  (relation_status(0, 0, 1) != 1 ? 7 :
  (relation_status(0, 0, 0) != 0 ? 8 :
  (metric_ratio_ok(1, 0, 0) != 1 ? 9 :
  (metric_ratio_ok(0, 1, 1) != 1 ? 10 :
  (metric_ratio_ok(0, 0, 1) != 0 ? 11 :
  (interval_dominates_1d(0, 1, 3, 4, 6) != 1 ? 12 :
  (interval_dominates_1d(1, 7, 9, 4, 6) != 1 ? 13 :
  (compare_baseline_1d(0, 5, 5, 5, 5) != 2 ? 14 :
  (profile_complete(4, 4) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? paginate_remaining(a, b, c) :
  (mode == 2 ? relation_status(a, b, c) :
  (mode == 3 ? metric_ratio_ok(a, b, c) :
  (mode == 4 ? interval_dominates_1d(a, b, c, d, e) :
  (mode == 5 ? compare_baseline_1d(a, b, c, d, e) :
  (mode == 6 ? profile_complete(a, b) : -99))))));
