// Pure-GS extraction: src/evolution.mjs:10646-10745 (guardedProductCoordinates setup, component partitioning, budget, guard classification)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn proj_idx_in_shape(has_i: int, i_neg: int, i: int, shape: int) -> int =
  (has_i != 0 && i_neg == 0 && i < shape) ? 1 : 0;

fn force_shape_flag(task_shape: int, has_base_w: int, shape_eq_base: int) -> int =
  (task_shape != 0 && (has_base_w == 0 || shape_eq_base == 0)) ? 1 : 0;

fn guarded_coords_enter(has_noncontract_nontrue: int) -> int =
  has_noncontract_nontrue != 0 ? 1 : 0;

fn work_budget(fields_len: int, entries_len: int) -> int =
  32 * (fields_len + entries_len + 1);

fn budget_exhausted(work: int, n: int, budget: int) -> int =
  work + n > budget ? 1 : 0;

fn component_solve_mode(has_noncontract: int, all_true: int) -> int =
  has_noncontract == 0 ? 0 :
  all_true != 0 ? 1 : 2;

fn entry_guard_class(is_true: int, is_lit_false: int) -> int =
  is_true != 0 ? 1 :
  is_lit_false != 0 ? 0 : 2;

fn select_leaf_action(i_eq_len: int, has_noncontract_active: int) -> int =
  i_eq_len == 0 ? 0 :
  has_noncontract_active != 0 ? 2 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? proj_idx_in_shape(a, b, c, d) :
  op == 1 ? force_shape_flag(a, b, c) :
  op == 2 ? guarded_coords_enter(a) :
  op == 3 ? work_budget(a, b) :
  op == 4 ? budget_exhausted(a, b, c) :
  op == 5 ? component_solve_mode(a, b) :
  op == 6 ? entry_guard_class(a, b) :
  op == 7 ? select_leaf_action(a, b) : 0;
