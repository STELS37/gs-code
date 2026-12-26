fn generic_seq_route(has_source: int, incremental: int, has_budget: int, result_ok: int) -> int =
  incremental == 1 ?
    (has_budget == 1 ?
      (result_ok == 1 ? (has_source == 1 ? 2 : 3) : (has_source == 1 ? 1 : 0)) :
      (has_source == 1 ? 1 : 0)) :
    (has_source == 1 ? 1 : 0);

fn derived_admit(incremental: int, has_budget: int, is_persist: int, is_counted: int) -> int =
  incremental == 1 ? (has_budget == 1 ? (is_persist == 1 ? (is_counted == 0 ? 1 : 0) : 0) : 0) : 0;

fn fold_plan_route(incremental: int, has_budget: int, all_bigint_caps: int, is_affine: int, has_moment: int, plan_accept: int) -> int =
  incremental == 0 ? 0 :
  has_budget == 0 ? 0 :
  all_bigint_caps == 0 ? 1 :
  is_affine == 1 ? 2 :
  has_moment == 1 ? 3 :
  plan_accept == 1 ? 5 : 4;

fn additive_token_state(has_record: int, token_eq: int, has_path: int, index_sens: int, shifted: int, has_rel: int) -> int =
  has_record == 0 ? 3 :
  token_eq == 1 ? 1 :
  has_path == 0 ? 3 :
  index_sens == 1 ? (shifted == 1 ? (has_rel == 1 ? 2 : 4) : 2) : 2;

fn cell_delta_apply(total: int, before_ok: int, before_val: int, after_ok: int, after_val: int) -> int =
  total + (after_ok == 1 ? after_val : 0) - (before_ok == 1 ? before_val : 0);

fn cell_changed(before_eq_after: int, index_sens: int, at_eq_next: int) -> int =
  before_eq_after == 1 ? (index_sens == 0 ? 0 : (at_eq_next == 1 ? 0 : 1)) : 1;

fn fold_work_total(m1: int, m2: int, m3: int, m4: int, m5: int, m6: int, m7: int) -> int =
  m1 + m2 + m3 + m4 + m5 + m6 + m7;

fn probation_work_charge(work_before: int, work_after: int, result_ok: int, probe_len: int) -> int =
  result_ok == 0 ? probe_len : (work_after > work_before ? work_after - work_before : 0);

fn relative_plan_ok(index_sens: int, seed_is_bigint: int, is_persist: int) -> int =
  index_sens == 1 ? (seed_is_bigint == 1 ? (is_persist == 1 ? 1 : 0) : 0) : 0;

fn dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? generic_seq_route(a, b, c, d) :
  op == 1 ? derived_admit(a, b, c, d) :
  op == 2 ? fold_plan_route(a, b, c, d, e, f) :
  op == 3 ? additive_token_state(a, b, c, d, e, f) :
  op == 4 ? cell_delta_apply(a, b, c, d, e) :
  op == 5 ? cell_changed(a, b, c) :
  op == 6 ? fold_work_total(a, b, c, d, e, f, g) :
  op == 7 ? probation_work_charge(a, b, c, d) :
  op == 8 ? relative_plan_ok(a, b, c) :
  0 - 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op < 0 ? 0 - 1 :
  op > 8 ? 0 - 1 :
  a < 0 ? 0 - 1 :
  b < 0 ? 0 - 1 :
  c < 0 ? 0 - 1 :
  d < 0 ? 0 - 1 :
  e < 0 ? 0 - 1 :
  f < 0 ? 0 - 1 :
  g < 0 ? 0 - 1 :
  dispatch(op, a, b, c, d, e, f, g);
