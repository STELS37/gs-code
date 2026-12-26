fn min2(a: int, b: int) -> int = a < b ? a : b;

fn outer_query_pure(is_invoc: int, scalar_ok: int, seq_op: int) -> int =
  is_invoc == 0 ? (scalar_ok == 1 ? (seq_op == 0 ? 1 : 0) : 0) : 0;

fn outer_sample_limit(length: int) -> int =
  min2(8, length);

fn outer_batch_admit(prior_ok: int, length: int, plan_kind: int) -> int =
  prior_ok == 1 ? 1 : (length >= 128 ? 1 : (plan_kind == 2 ? 1 : 0));

fn outer_impact_invalidate(plan_kind: int, complement: int, shifted: int, length_changed: int) -> int =
  plan_kind == 1 ? (shifted == 1 ? 1 : 0) :
  (length_changed == 1 ?
    (plan_kind == 4 ? (complement == 0 ? 1 : 0) : (complement == 1 ? 1 : 0)) :
    0);

fn outer_impact_token_match(token: int, root: int) -> int =
  token == root ? 1 : 0;

fn outer_lookup_skip(plan_kind: int, seed_flag: int) -> int =
  plan_kind == 1 ? (seed_flag == 1 ? 1 : 0) :
  (plan_kind == 3 ? (seed_flag == 1 ? 1 : 0) :
  (plan_kind == 4 ? (seed_flag == 0 ? 1 : 0) : 0));

fn outer_fold_route(first_match_ok: int, observed_ok: int) -> int =
  first_match_ok == 1 ? 1 : (observed_ok == 1 ? 2 : 3);

fn outer_demand_count(extra_params: int) -> int =
  2 + extra_params;

fn outer_lease_ok(lease_status: int, retained_bytes: int, hist_bytes: int) -> int =
  lease_status == 1 ? retained_bytes + hist_bytes : 0;

fn dispatch(op: int, a: int, b: int, c: int, d: int) -> int =
  op == 0 ? outer_query_pure(a, b, c) :
  op == 1 ? outer_sample_limit(a) :
  op == 2 ? outer_batch_admit(a, b, c) :
  op == 3 ? outer_impact_invalidate(a, b, c, d) :
  op == 4 ? outer_impact_token_match(a, b) :
  op == 5 ? outer_lookup_skip(a, b) :
  op == 6 ? outer_fold_route(a, b) :
  op == 7 ? outer_demand_count(a) :
  op == 8 ? outer_lease_ok(a, b, c) :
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
  dispatch(op, a, b, c, d);
