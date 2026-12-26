// Pure-GS extraction: src/evolution.mjs:10746-10845 (solveProductCoordinates enqueue/attach/scale/primitivePivot guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn branch_fold_mode(same_expr: int) -> int =
  same_expr != 0 ? 1 : 0;

fn enqueue_entry_ok(deps_size: int, op_is_eq: int, is_true: int, already_queued: int) -> int =
  (deps_size != 0 && op_is_eq != 0 && is_true != 0 && already_queued == 0) ? 1 : 0;

fn pivot_name_add(is_int_field: int, op_is_eq: int, is_true: int) -> int =
  (is_int_field != 0 && op_is_eq != 0 && is_true != 0) ? 1 : 0;

fn task_field_hit(is_contract: int, deps_size: int) -> int =
  (is_contract == 0 && deps_size != 0) ? 1 : 0;

fn solve_coords_enter(force_shape: int, task_field: int) -> int =
  (force_shape != 0 || task_field != 0) ? 1 : 0;

fn scale_node_kind(k_is_one: int, k_is_neg_one: int, k_is_zero: int) -> int =
  k_is_one != 0 ? 1 :
  k_is_neg_one != 0 ? 2 :
  k_is_zero != 0 ? 0 : 3;

fn pivot_entry_eligible(op_is_eq: int, is_true: int, has_coeff: int, self_dep: int) -> int =
  (op_is_eq != 0 && is_true != 0 && has_coeff != 0 && self_dep == 0) ? 1 : 0;

fn gcd_unit_ready(divisor_eq_one: int) -> int =
  divisor_eq_one != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? branch_fold_mode(a) :
  op == 1 ? enqueue_entry_ok(a, b, c, d) :
  op == 2 ? pivot_name_add(a, b, c) :
  op == 3 ? task_field_hit(a, b) :
  op == 4 ? solve_coords_enter(a, b) :
  op == 5 ? scale_node_kind(a, b, c) :
  op == 6 ? pivot_entry_eligible(a, b, c, d) :
  op == 7 ? gcd_unit_ready(a) : 0;
