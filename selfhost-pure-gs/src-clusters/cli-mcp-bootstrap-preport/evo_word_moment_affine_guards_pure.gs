fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn affine_term_valid(coeff_nz: int, is_state_slot: int, has_state_already: int, power_eq_1: int, degree: int) -> int =
  (is_bool(coeff_nz) == 0 || is_bool(is_state_slot) == 0 || is_bool(has_state_already) == 0 ||
   is_bool(power_eq_1) == 0 || degree < 0) ? 0 :
  (coeff_nz == 0) ? 1 :
  (is_state_slot == 1) ? ((has_state_already == 1 || power_eq_1 == 0) ? 0 : 2) :
  (degree > 32) ? 0 : 3;

fn affine_law_unit_valid(is_coupled: int, linear_len: int, coeff_eq_1: int, factors_len: int, has_nonzero_bias_deg: int) -> int =
  (is_bool(is_coupled) == 0 || linear_len < 0 || is_bool(coeff_eq_1) == 0 ||
   factors_len < 0 || is_bool(has_nonzero_bias_deg) == 0) ? 0 :
  ((is_coupled == 0 && linear_len == 1 && coeff_eq_1 == 1 && factors_len == 0) ? 2 :
   ((has_nonzero_bias_deg == 1) ? 0 : 1));

fn rational_moment_shift_ok(shift: int) -> int =
  (shift >= 0 && shift <= 32) ? 1 : 0;

fn clock_moment_degree_ok(degree: int) -> int =
  (degree >= 0 && degree <= 32) ? 1 : 0;

fn constant_affine_matrix_ok(laws_len: int, any_nonzero_bias_deg: int, any_term_factors: int) -> int =
  (laws_len < 0 || is_bool(any_nonzero_bias_deg) == 0 || is_bool(any_term_factors) == 0) ? 0 :
  (laws_len == 0 || any_nonzero_bias_deg == 1 || any_term_factors == 1) ? 0 : 1;

fn affine_matrix_dim(width: int) -> int =
  (width > 0 && width <= 1024) ? (2 * width) : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 25601) ? (
    (op == 0) ? affine_term_valid(a1, a2, a3, a4, a5) :
    (op == 1) ? affine_law_unit_valid(a1, a2, a3, a4, a5) :
    (op == 2) ? rational_moment_shift_ok(a1) :
    (op == 3) ? clock_moment_degree_ok(a1) :
    (op == 4) ? constant_affine_matrix_ok(a1, a2, a3) :
    (op == 5) ? affine_matrix_dim(a1) : 0
  ) : 0;
