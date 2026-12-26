fn additive_unit_mult_ok(unit_mult: int, eval_eq_one: int) -> int =
  (unit_mult == 1 || eval_eq_one == 1) ? 1 : 0;

fn additive_is_separable(has_split: int) -> int =
  has_split != 0 ? 1 : 0;

fn additive_index_sensitive(dep_idx: int, has_split: int) -> int =
  (dep_idx != 0 && has_split == 0) ? 1 : 0;

fn vector_seed_accept(is_array: int, len: int, width: int) -> int =
  (is_array == 1 && len == width) ? 1 : 0;

fn rel_combine_len(left_len: int, right_len: int) -> int =
  left_len + right_len;

fn rel_combine_mult(has_shift: int, left_mult: int, right_mult: int) -> int =
  has_shift != 0 ? 1 : (left_mult * right_mult);

fn ordered_plan_eligible(has_scalar: int, has_vector: int, is_finite_bool_total: int) -> int =
  (has_scalar != 0 || has_vector != 0 || is_finite_bool_total != 0) ? 1 : 0;

fn scalar_total_result(has_split: int, seed: int, total: int, prefix: int) -> int =
  has_split != 0 ? (seed + total + prefix) : (seed + total);

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32101 :
  op == 1 ? additive_unit_mult_ok(a, b) :
  op == 2 ? additive_is_separable(a) :
  op == 3 ? additive_index_sensitive(a, b) :
  op == 4 ? vector_seed_accept(a, b, c) :
  op == 5 ? rel_combine_len(a, b) :
  op == 6 ? rel_combine_mult(a, b, c) :
  op == 7 ? ordered_plan_eligible(a, b, c) :
  op == 8 ? scalar_total_result(a, b, c, d) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
