// Pure-GS port of src/evolution.mjs:19846-19945 (W254)
// Vector emission dispatch guards for round moments, shifts, polynomial tables, affine_power & mul_hi

fn round_moment_tail_flags(has_shift: int, inverse: int) -> int =
  (has_shift != 0 ? 1 : 0) + (inverse != 1 ? 2 : 0);

fn cmp_opcode_byte(is_eq: int) -> int =
  is_eq != 0 ? 118 : 102;

fn shift_vec_opcode(is_shr: int) -> int =
  is_shr != 0 ? 69 : 71;

fn poly_plan_mode(is_static: int, is_period: int, period_val: int) -> int =
  is_static != 0 ? 1 :
  is_period != 0 ? (period_val == 1 ? 2 : 3) :
  4;

fn poly_table_stride(degree: int) -> int =
  4 * (degree + 1);

fn mulhi_combine_mode(lanes: int) -> int =
  lanes == 16 ? 2 : 1;

fn masked_init_mode(masked: int, lanes: int) -> int =
  masked == 0 ? 0 :
  lanes == 8 ? 1 :
  2;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? round_moment_tail_flags(a1, a2) :
  op == 2 ? cmp_opcode_byte(a1) :
  op == 3 ? shift_vec_opcode(a1) :
  op == 4 ? poly_plan_mode(a1, a2, a3) :
  op == 5 ? poly_table_stride(a1) :
  op == 6 ? mulhi_combine_mode(a1) :
  op == 7 ? masked_init_mode(a1, a2) :
  9999;
