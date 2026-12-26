// Pure-GS port of src/evolution.mjs:19346-19445 (W249)
// Affine branch dispatch, closed-form naming, binary algebraic fold & bitwise/polynomial gates

fn affine_branch_kind(is_coupled: int, has_fixed: int, is_unit: int, a_zero: int, a_const: int, rounds_const: int) -> int =
  is_coupled != 0 ? (has_fixed != 0 ? 1 : 2) :
  is_unit != 0 ? 3 :
  a_zero != 0 ? 4 :
  (a_const != 0 && rounds_const != 0) ? 5 :
  6;

fn closed_form_name_code(powering: int, moments_sz: int, constant_power: int) -> int =
  powering != 0 ? 1 :
  moments_sz != 0 ? 2 :
  constant_power != 0 ? 3 :
  4;

fn binary_fold_tag(op_id: int, x_const: int, x_val: int, y_const: int, y_val: int, same_ab: int) -> int =
  (x_const != 0 && y_const != 0) ? 10 :
  ((op_id == 1 || op_id == 4 || op_id == 6) && x_const != 0 && x_val == 0) ? 11 :
  ((op_id == 1 || op_id == 4 || op_id == 6) && y_const != 0 && y_val == 0) ? 12 :
  (op_id == 3 && ((x_const != 0 && x_val == 0) || (y_const != 0 && y_val == 0))) ? 13 :
  (op_id == 3 && x_const != 0 && x_val == 1) ? 11 :
  (op_id == 3 && y_const != 0 && y_val == 1) ? 12 :
  (op_id == 5 && ((x_const != 0 && x_val == 0) || (y_const != 0 && y_val == 0))) ? 13 :
  (op_id == 5 && x_const != 0 && x_val == 4294967295) ? 11 :
  (op_id == 5 && y_const != 0 && y_val == 4294967295) ? 12 :
  (same_ab != 0 && (op_id == 2 || op_id == 4)) ? 13 :
  (same_ab != 0 && (op_id == 6 || op_id == 5)) ? 12 :
  14;

fn bitwise_op_allowed(op_id: int) -> int =
  (op_id == 4 || op_id == 5 || op_id == 6) ? 1 : 9401;

fn bitwise_endpoint_kind(id_eq_c: int, uses_state: int, uses_round: int, op_id: int) -> int =
  id_eq_c != 0 ? 1 :
  (uses_state == 0 && uses_round == 0) ? 2 :
  bitwise_op_allowed(op_id) == 1 ? 3 :
  9501;

fn attempt_error_policy(is_decline: int) -> int =
  is_decline != 0 ? 1 : 9601;

fn poly_plan_gate(all_ok: int, is_period: int, has_table: int) -> int =
  all_ok == 0 ? 9701 :
  (1 + (is_period != 0 ? 2 : 0) + (has_table != 0 ? 1 : 0));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? affine_branch_kind(a1, a2, a3, a4, a5, a6) :
  op == 2 ? closed_form_name_code(a1, a2, a3) :
  op == 3 ? binary_fold_tag(a1, a2, a3, a4, a5, a6) :
  op == 4 ? bitwise_op_allowed(a1) :
  op == 5 ? bitwise_endpoint_kind(a1, a2, a3, a4) :
  op == 6 ? attempt_error_policy(a1) :
  op == 7 ? poly_plan_gate(a1, a2, a3) :
  9999;
