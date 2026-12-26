fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn poly_degree_budget_ok(degree: int) -> int =
  (degree >= 0 && degree <= 32) ? 1 : 0;

fn reduce_scale_needed(scale_gt1: int, is_arith: int) -> int =
  (is_bool(scale_gt1) == 0 || is_bool(is_arith) == 0) ? 0 :
  (scale_gt1 == 1 && is_arith == 1) ? 1 : 0;

fn event_affine_flip_lt_pos(v_abs: int, d: int) -> int =
  (v_abs <= 0 || d <= 0) ? 0 :
  (1 + ((v_abs + d - 1) / d));

fn event_affine_flip_lt_neg(v: int, d_abs: int) -> int =
  (v < 0 || d_abs <= 0) ? 0 :
  (2 + (v / d_abs));

fn event_affine_flip_eq(v_zero: int, v_abs: int, d_abs: int) -> int =
  (is_bool(v_zero) == 0 || v_abs < 0 || d_abs <= 0) ? 0 :
  (v_zero == 1) ? 1 :
  (v_abs > 0 && (v_abs % d_abs) == 0) ? (1 + (v_abs / d_abs)) : 0;

fn event_atom_cmp_mode(is_cmp: int, is_int: int, all_arith: int, is_eq_ne: int) -> int =
  (is_bool(is_cmp) == 0 || is_bool(is_int) == 0 || is_bool(all_arith) == 0 || is_bool(is_eq_ne) == 0) ? 0 :
  (is_cmp == 1 && is_int == 1 && all_arith == 1) ? ((is_eq_ne == 1) ? 1 : 2) : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26601) ? (
    (op == 0) ? poly_degree_budget_ok(a1) :
    (op == 1) ? reduce_scale_needed(a1, a2) :
    (op == 2) ? event_affine_flip_lt_pos(a1, a2) :
    (op == 3) ? event_affine_flip_lt_neg(a1, a2) :
    (op == 4) ? event_affine_flip_eq(a1, a2, a3) :
    (op == 5) ? event_atom_cmp_mode(a1, a2, a3, a4) : 0
  ) : 0;
