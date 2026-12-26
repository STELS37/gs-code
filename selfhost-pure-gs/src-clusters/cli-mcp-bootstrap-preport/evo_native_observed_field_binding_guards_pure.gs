fn bind_block_ready(by_id_size: int, has_impl: int, any_null_binding: int) -> int =
  ((by_id_size > 0 || has_impl == 1) && any_null_binding == 0) ? 1 : 0;

fn field_limit(scope_budget: int) -> int =
  (scope_budget / 8) < 65536 ? (scope_budget / 8) : 65536;

fn observed_field_limit_ok(scope_budget: int) -> int =
  field_limit(scope_budget) >= 512 ? 1 : 0;

fn typed_obs_fits(value_bytes: int, limit: int) -> int =
  value_bytes <= limit ? 1 : 0;

fn selector_guards_cap_ok(guards_size: int) -> int =
  guards_size <= 32 ? 1 : 0;

fn field_view_id_fits(id_len: int, limit: int) -> int =
  (2 * id_len + 256) <= limit ? 1 : 0;

fn field_read_dynamic(selectors_len: int, paths_len: int) -> int =
  (selectors_len > 0 && paths_len > 1) ? 1 : 0;

fn source_for_field_parts_valid(is_field_prefix: int, is_array: int, parts_len: int, has_sets: int, paths_is_array: int, paths_len: int) -> int =
  (is_field_prefix == 1 && is_array == 1 && parts_len == 2 && has_sets == 1 && paths_is_array == 1 && paths_len > 0) ? 1 : 0;

fn namespace_dynamic_flag(selectors_len: int, any_dynamic_field: int) -> int =
  (selectors_len > 0 && any_dynamic_field == 1) ? 1 : 0;

fn evo_native_observed_field_binding_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? bind_block_ready(a, b, c) :
  op == 2 ? observed_field_limit_ok(a) :
  op == 3 ? typed_obs_fits(a, b) :
  op == 4 ? selector_guards_cap_ok(a) :
  op == 5 ? field_view_id_fits(a, b) :
  op == 6 ? field_read_dynamic(a, b) :
  op == 7 ? source_for_field_parts_valid(a, b, c, d, e, f) :
  op == 8 ? namespace_dynamic_flag(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  evo_native_observed_field_binding_dispatch(op, a, b, c, d, e, f, g);
