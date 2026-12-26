// Pure-GS extraction: src/evolution.mjs:10146-10245 (interval projection, exclusionResult & booleanResult guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn project_interval_clamp(has_lo: int, lo: int, has_hi: int, hi: int, offset: int) -> int =
  (has_lo != 0 && offset < lo) ? lo :
  ((has_hi != 0 && offset > hi) ? hi : offset);

fn project_interval_delta(value: int, offset: int) -> int =
  value < offset ? (offset - value) : (value - offset);

fn select_tree_mode(lo: int, hi: int) -> int =
  (hi - lo) == 1 ? 1 : 2;

fn exclusion_pred_ok(op_is_ne: int, args_len: int, bound_is_exact: int) -> int =
  (op_is_ne != 0 && args_len == 2 && bound_is_exact != 0) ? 1 : 0;

fn exclusion_eligible(has_task_guard: int, forbidden_size: int) -> int =
  (has_task_guard != 0 && forbidden_size >= 2) ? 1 : 0;

fn bool_result_type_ok(is_int: int, is_bool: int) -> int =
  (is_int != 0 || is_bool != 0) ? 1 : 0;

fn add_bound_sides(kind_is_lower: int, kind_is_upper: int) -> int =
  (kind_is_upper == 0 ? 1 : 0) + (kind_is_lower == 0 ? 2 : 0);

fn bool_eq_exact_eligible(type_is_bool: int, op_is_eq: int, some_res: int, all_res: int) -> int =
  (type_is_bool != 0 && op_is_eq != 0 && some_res != 0 && all_res == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? project_interval_clamp(a, b, c, d, e) :
  op == 1 ? project_interval_delta(a, b) :
  op == 2 ? select_tree_mode(a, b) :
  op == 3 ? exclusion_pred_ok(a, b, c) :
  op == 4 ? exclusion_eligible(a, b) :
  op == 5 ? bool_result_type_ok(a, b) :
  op == 6 ? add_bound_sides(a, b) :
  op == 7 ? bool_eq_exact_eligible(a, b, c, d) : 0;
