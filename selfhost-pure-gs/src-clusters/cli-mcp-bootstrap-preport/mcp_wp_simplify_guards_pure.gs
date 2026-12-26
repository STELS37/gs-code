// Pure-GS extraction: src/mcp-stdio.mjs:6486-6585 (WP algebraic & boolean constant-fold routing guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn add_fold_route(has_a: int, has_b: int, a_zero: int, b_zero: int, b_neg: int) -> int =
  (has_a != 0 && has_b != 0) ? 1 :
  (b_zero != 0 ? 2 : (a_zero != 0 ? 3 : (b_neg != 0 ? 4 : 0)));

fn sub_fold_route(has_a: int, has_b: int, b_zero: int, a_zero: int, b_neg: int) -> int =
  (has_a != 0 && has_b != 0) ? 1 :
  (b_zero != 0 ? 2 : (a_zero != 0 ? 3 : (b_neg != 0 ? 4 : 0)));

fn mul_fold_route(has_a: int, has_b: int, either_zero: int, a_one: int, b_one: int) -> int =
  (has_a != 0 && has_b != 0) ? 1 :
  (either_zero != 0 ? 2 : (a_one != 0 ? 3 : (b_one != 0 ? 4 : 0)));

fn and_fold_route(a_true: int, b_true: int, either_false: int) -> int =
  a_true != 0 ? 1 : (b_true != 0 ? 2 : (either_false != 0 ? 3 : 0));

fn or_fold_route(a_false: int, b_false: int, either_true: int) -> int =
  a_false != 0 ? 1 : (b_false != 0 ? 2 : (either_true != 0 ? 3 : 0));

fn if_fold_route(c_true: int, c_false: int, arms_eq: int) -> int =
  c_true != 0 ? 1 : (c_false != 0 ? 2 : (arms_eq != 0 ? 3 : 0));

fn cmp_same_operand_val(cmp_code: int) -> int =
  (cmp_code == 0 || cmp_code == 3 || cmp_code == 5) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? add_fold_route(a, b, c, d, e) :
  op == 1 ? sub_fold_route(a, b, c, d, e) :
  op == 2 ? mul_fold_route(a, b, c, d, e) :
  op == 3 ? and_fold_route(a, b, c) :
  op == 4 ? or_fold_route(a, b, c) :
  op == 5 ? if_fold_route(a, b, c) :
  op == 6 ? cmp_same_operand_val(a) :
  99;
