fn group_sink_merge_multi_ok(sinks_len: int) -> int =
  sinks_len > 1 ? 1 : 0;

fn observed_plan_eligible(is_int_res: int, first3_int: int, has_ints_rest: int, all_allowed_rest: int, is_total: int, is_scalar_region: int) -> int =
  (is_int_res == 1 && first3_int == 1 && has_ints_rest == 1 && all_allowed_rest == 1 && is_total == 1 && is_scalar_region == 1) ? 1 : 0;

fn observed_plan_bounded_affine(has_affine: int, is_unit_mul: int, is_lit_mul: int, lit_val_code: int) -> int =
  (has_affine == 1 && (is_unit_mul == 1 || (is_lit_mul == 1 && (lit_val_code == 0 || lit_val_code == 1 || lit_val_code == 2)))) ? 1 : 0;

fn observed_source_reusable(is_frozen: int, is_array_or_persistent: int) -> int =
  (is_frozen == 1 && is_array_or_persistent == 1) ? 1 : 0;

fn observed_limit(scope_budget: int) -> int =
  (scope_budget / 8) < 65536 ? (scope_budget / 8) : 65536;

fn observed_scalar_binding_limit(scope_budget: int, value_bytes: int, is_scalar_product: int) -> int =
  (is_scalar_product == 1 && value_bytes <= observed_limit(scope_budget)) ? 1 : 0;

fn projected_identity_key_fits(key_len: int, scope_budget: int) -> int =
  (2 * key_len + 256) <= observed_limit(scope_budget) ? 1 : 0;

fn projected_value_token_revision(has_current: int, has_prior: int, has_before: int, same_root: int, prior_token: int, epoch_token: int, diff_ranges_len: int) -> int =
  (has_current == 0 && has_prior == 1 && has_before == 1 && same_root == 0 && prior_token < epoch_token && diff_ranges_len > 0) ? 1 : 0;

fn derived_impacts_chain_step_ok(link_present: int, link_from: int, cursor: int, token: int, steps_used: int) -> int =
  (link_present == 1 && steps_used < 128 && link_from < cursor && link_from >= token) ? 1 : 0;

fn evo_native_observed_plan_projection_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? group_sink_merge_multi_ok(a) :
  op == 2 ? observed_plan_eligible(a, b, c, d, e, f) :
  op == 3 ? observed_plan_bounded_affine(a, b, c, d) :
  op == 4 ? observed_source_reusable(a, b) :
  op == 5 ? observed_scalar_binding_limit(a, b, c) :
  op == 6 ? projected_identity_key_fits(a, b) :
  op == 7 ? projected_value_token_revision(a, b, c, d, e, f, g) :
  op == 8 ? derived_impacts_chain_step_ok(a, b, c, d, e) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  evo_native_observed_plan_projection_dispatch(op, a, b, c, d, e, f, g);
