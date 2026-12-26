fn constant_comparison(cmp_op: int, is_zero: int, is_pos: int) -> int =
  cmp_op == 0 ? (is_zero == 1 ? 1 : 0) :
  (cmp_op == 1 ? (is_zero == 0 ? 1 : 0) :
  (cmp_op == 2 ? (is_zero == 0 ? (is_pos == 0 ? 1 : 0) : 0) :
  (cmp_op == 3 ? (is_zero == 1 ? 1 : (is_pos == 0 ? 1 : 0)) :
  (cmp_op == 4 ? (is_zero == 0 ? (is_pos == 1 ? 1 : 0) : 0) :
  (cmp_op == 5 ? (is_zero == 1 ? 1 : (is_pos == 1 ? 1 : 0)) : 9)))));

fn inverse_comparison(cmp_op: int) -> int =
  cmp_op == 0 ? 1 :
  (cmp_op == 1 ? 0 :
  (cmp_op == 2 ? 5 :
  (cmp_op == 3 ? 4 :
  (cmp_op == 4 ? 3 :
  (cmp_op == 5 ? 2 : 9)))));

fn stable_affine_coeff_ok(cmp_op: int, a_zero: int, a_pos: int, b_zero: int, b_pos: int) -> int =
  a_zero == 1 ? 0 :
  (b_zero == 1 ? 0 :
  (cmp_op == 0 ? 1 :
  (cmp_op == 1 ? 1 :
  (a_pos == b_pos ? 1 : 0))));

fn stable_affine_cross_eq(const_a: int, b: int, const_b: int, a: int) -> int =
  const_a * b == const_b * a ? 1 : 0;

fn power_flow_allowed(has_powered: int, dynamic: int, is_translation: int, unresolved: int) -> int =
  has_powered == 1 ? (unresolved == 0 ? (dynamic == 0 ? 1 : (is_translation == 1 ? 1 : 0)) : 0) : 0;

fn classify_mode(is_stable: int, is_translation: int, cmp_op: int) -> int =
  is_stable == 1 ? 1 : (is_translation == 1 ? (cmp_op == 1 ? 0 : 2) : 0);

fn classify_not_mode(has_row: int, inverse_op: int, stable_inv: int, is_translation: int) -> int =
  has_row == 0 ? 0 : (stable_inv == 1 ? 1 : (is_translation == 1 ? (inverse_op == 1 ? 0 : 2) : 0));

fn translated_is_identity(coeff_size: int, delta_const: int) -> int =
  coeff_size == 0 ? (delta_const == 0 ? 1 : 0) : 0;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? constant_comparison(a1, a2, a3) :
  (op == 2 ? inverse_comparison(a1) :
  (op == 3 ? stable_affine_coeff_ok(a1, a2, a3, a4, a5) :
  (op == 4 ? stable_affine_cross_eq(a1, a2, a3, a4) :
  (op == 5 ? power_flow_allowed(a1, a2, a3, a4) :
  (op == 6 ? classify_mode(a1, a2, a3) :
  (op == 7 ? classify_not_mode(a1, a2, a3, a4) :
  (op == 8 ? translated_is_identity(a1, a2) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
