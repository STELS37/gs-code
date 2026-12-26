fn pred_guard(is_eq: int, val_neg: int, val_zero: int, lead_neg: int) -> int =
  (is_eq == 0 ? (val_neg == 1 ? 1 : 0) : (is_eq == 1 ? (val_zero == 1 ? 1 : 0) : 0))
  + ((is_eq == 1 && lead_neg == 1) ? 2 : 0);

fn choice_guard(is_const: int, const_truth: int, has_test: int, test_truth: int, opp_truth: int, want_truth: int) -> int =
  is_const == 1
    ? (const_truth == 1 ? 10 : 11)
    : (has_test == 1
      ? (test_truth == 1 ? 20 : 21)
      : ((want_truth == 1 && opp_truth == 1) ? 30 : 40));

fn cert_guard(next_matches: int, is_lt: int, even_sign_ok: int, allow_drift: int, same_terms: int) -> int =
  next_matches == 1
    ? 1
    : ((is_lt == 1 && even_sign_ok == 1)
      ? 2
      : (allow_drift == 0 ? 0 : (same_terms == 1 ? 3 : 0)));

fn search_bounds_guard(period: int, cycles_len: int, examined: int, attempts: int) -> int =
  (period >= 1 && period <= 8 && cycles_len < 16 && examined <= 384 && attempts < 24) ? 1 : 0;

fn cycle_accept_guard(stable_only: int, period: int, has_kernel: int, all_zero_drift: int, finite: int, seen: int) -> int =
  (stable_only == 0 && period == 1 && has_kernel == 1 && all_zero_drift == 1)
    ? 0
    : (((stable_only == 0 || finite == 0) && seen == 0) ? 1 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27001
  : op == 1 ? pred_guard(a, b, c, d)
  : op == 2 ? choice_guard(a, b, c, d, e, f)
  : op == 3 ? cert_guard(a, b, c, d, e)
  : op == 4 ? search_bounds_guard(a, b, c, d)
  : op == 5 ? cycle_accept_guard(a, b, c, d, e, f)
  : -1;
